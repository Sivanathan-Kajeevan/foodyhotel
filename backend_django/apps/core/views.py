from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from django.shortcuts import get_object_or_404
from django.utils import timezone
from decimal import Decimal
import uuid
import urllib.parse

from .models import (
    Restaurant, StaffUser, Category, MenuItem, DiningTable,
    Order, OrderLineItem, PaymentReceipt, RefundRecord,
    TableReservation, CustomerLoyalty
)
from .serializers import (
    OrderSerializer, CreateOrderSerializer, PaymentReceiptSerializer,
    RefundRecordSerializer, TableReservationSerializer,
    CustomerLoyaltySerializer, CategorySerializer, MenuItemSerializer,
    DiningTableSerializer, StaffUserSerializer
)
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer


def get_default_restaurant():
    return Restaurant.objects.first() or Restaurant.objects.create(
        name="FOODY Restaurant",
        slug="foody",
        phone="+94728044969",
        address="Beach Road, Trincomalee",
        currency="Rs."
    )


class OrderViewSet(viewsets.ModelViewSet):
    queryset = Order.objects.all()
    serializer_class = OrderSerializer

    def get_queryset(self):
        restaurant = get_default_restaurant()
        qs = Order.objects.filter(restaurant=restaurant)
        status_filter = self.request.query_params.get('status')
        if status_filter and status_filter != 'all':
            qs = qs.filter(status=status_filter)
        return qs

    def create(self, request, *args, **kwargs):
        serializer = CreateOrderSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        restaurant = get_default_restaurant()

        # Generate unique order id
        order_count = Order.objects.filter(restaurant=restaurant).count() + 1
        order_id = f"FDY-{str(order_count).zfill(4)}"

        order = Order.objects.create(
            id=order_id,
            restaurant=restaurant,
            table_number=data['table_number'],
            customer_name=data['customer_name'],
            customer_phone=data['customer_phone'],
            customer_email=data.get('customer_email', ''),
            order_notes=data.get('order_notes', ''),
            tracking_token=str(uuid.uuid4()).replace('-', '')[:16],
            payment_status='unpaid',
            status='New'
        )

        grand_total = Decimal('0.00')

        # Strict Pricing Formula (Section 1 & 2 of Specification)
        for item_data in data['items']:
            base_price = Decimal(str(item_data['base_price']))
            customization_charge = Decimal('0.00')
            customizations = item_data.get('selected_customizations', [])

            for group in customizations:
                for opt in group.get('selectedOptions', []):
                    delta = Decimal(str(opt.get('priceDelta', 0)))
                    if delta > 0:
                        customization_charge += delta

            # Unit Price = Base Food Price + Sum of Paid Customizations
            unit_price = base_price + customization_charge
            qty = item_data['quantity']
            line_total = unit_price * qty
            grand_total += line_total

            OrderLineItem.objects.create(
                order=order,
                item_name=item_data['name'],
                base_price=base_price,
                unit_price=unit_price,
                quantity=qty,
                line_total=line_total,
                selected_customizations=customizations,
                special_instructions=item_data.get('special_instructions', '')
            )

        order.total_amount = grand_total
        order.save()

        # Real-time WebSocket Broadcast
        self._broadcast_event('order_created', {'order_id': order.id, 'table': order.table_number})

        return Response(OrderSerializer(order).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'])
    def pay(self, request, pk=None):
        """Record payment, generate stored receipt, and award loyalty points."""
        order = self.get_object()
        paid_amount = Decimal(str(request.data.get('paidAmount', order.total_amount)))
        payment_method = request.data.get('paymentMethod', 'cash')
        cashier_name = request.data.get('cashierName', 'Staff Cashier')

        order.payment_status = 'paid'
        order.payment_method = payment_method
        order.paid_amount = paid_amount
        order.paid_at = timezone.now()
        order.save()

        # Generate Stored Official Receipt
        receipt_num = f"RCP-{order.restaurant.slug.upper()}-{order.id}"
        items_snapshot = [
            {
                'name': it.item_name,
                'quantity': it.quantity,
                'unitPrice': float(it.unit_price),
                'totalPrice': float(it.line_total),
                'customizations': it.selected_customizations
            }
            for it in order.items.all()
        ]

        receipt = PaymentReceipt.objects.create(
            id=f"RCP-{uuid.uuid4().hex[:8].upper()}",
            restaurant=order.restaurant,
            order=order,
            receipt_number=receipt_num,
            customer_name=order.customer_name,
            customer_phone=order.customer_phone,
            table_number=order.table_number,
            items_snapshot=items_snapshot,
            total_amount=order.total_amount,
            paid_amount=paid_amount,
            payment_method=payment_method,
            payment_status='paid',
            cashier_name=cashier_name
        )

        # Award Loyalty Points (1 point per 100 LKR)
        loyalty, _ = CustomerLoyalty.objects.get_or_create(
            restaurant=order.restaurant,
            phone=order.customer_phone,
            defaults={'customer_name': order.customer_name}
        )
        points_earned = loyalty.award_points_for_payment(paid_amount)

        self._broadcast_event('payment_updated', {'order_id': order.id, 'receipt_id': receipt.id})

        return Response({
            'success': True,
            'order': OrderSerializer(order).data,
            'receipt': PaymentReceiptSerializer(receipt).data,
            'pointsEarned': points_earned
        })

    @action(detail=True, methods=['post'])
    def refund(self, request, pk=None):
        """Process full or partial refund with complete financial audit log."""
        order = self.get_object()
        refund_amount = Decimal(str(request.data.get('refundAmount', order.paid_amount)))
        reason = request.data.get('refundReason', 'Customer Cancellation')
        method = request.data.get('refundMethod', order.payment_method or 'cash')
        notes = request.data.get('notes', '')

        order.refunded_amount += refund_amount
        if order.refunded_amount >= order.paid_amount:
            order.payment_status = 'refunded'
        else:
            order.payment_status = 'partially_refunded'
        order.save()

        # Create Refund Record
        refund = RefundRecord.objects.create(
            id=f"RFD-{uuid.uuid4().hex[:8].upper()}",
            restaurant=order.restaurant,
            order=order,
            customer_name=order.customer_name,
            customer_phone=order.customer_phone,
            original_amount=order.paid_amount,
            refund_amount=refund_amount,
            refund_reason=reason,
            refund_method=method,
            processed_by=request.user.username if request.user.is_authenticated else 'Admin',
            notes=notes
        )

        self._broadcast_event('refund_processed', {'order_id': order.id, 'refund_id': refund.id})

        return Response({
            'success': True,
            'order': OrderSerializer(order).data,
            'refund': RefundRecordSerializer(refund).data
        })

    @action(detail=True, methods=['post'])
    def serve(self, request, pk=None):
        """Mark order served and generate final WhatsApp billing payload."""
        order = self.get_object()
        order.status = 'Completed'
        order.whatsapp_billing_status = 'ready_to_send'
        order.save()

        self._broadcast_event('order_status_updated', {'order_id': order.id, 'status': 'Completed'})
        return Response(OrderSerializer(order).data)

    @action(detail=True, methods=['post'])
    def send_whatsapp_bill(self, request, pk=None):
        """Deliver final bill to WhatsApp after dining is served."""
        order = self.get_object()
        clean_phone = ''.join(c for c in order.customer_phone if c.isdigit())
        if clean_phone.startswith('0'):
            clean_phone = '94' + clean_phone[1:]
        elif not clean_phone.startswith('94'):
            clean_phone = '94' + clean_phone

        bill_text = f"🍽️ *{order.restaurant.name} - FINAL BILL*\nOrder #{order.id} | Table {order.table_number}\nTotal: {order.restaurant.currency} {order.total_amount}\nStatus: {order.payment_status.upper()}\nThank you for dining with us!"
        encoded_msg = urllib.parse.quote(bill_text)
        whatsapp_url = f"https://api.whatsapp.com/send?phone={clean_phone}&text={encoded_msg}"

        order.whatsapp_billing_status = 'sent'
        order.whatsapp_billing_timestamp = timezone.now()
        order.final_bill_text = bill_text
        order.save()

        return Response({
            'success': True,
            'customerWhatsAppUrl': whatsapp_url,
            'order': OrderSerializer(order).data
        })

    def _broadcast_event(self, event_type, data):
        try:
            channel_layer = get_channel_layer()
            async_to_sync(channel_layer.group_send)(
                'restaurant_orders',
                {
                    'type': 'order_event',
                    'event_type': event_type,
                    'data': data
                }
            )
        except Exception:
            pass


class TableReservationViewSet(viewsets.ModelViewSet):
    queryset = TableReservation.objects.all()
    serializer_class = TableReservationSerializer

    def create(self, request, *args, **kwargs):
        restaurant = get_default_restaurant()
        res_count = TableReservation.objects.filter(restaurant=restaurant).count() + 1
        res_id = f"RSV-{str(res_count).zfill(4)}"

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reservation = serializer.save(id=res_id, restaurant=restaurant)

        return Response({'success': True, 'reservation': TableReservationSerializer(reservation).data}, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['put'])
    def update_status(self, request, pk=None):
        reservation = self.get_object()
        new_status = request.data.get('status', reservation.status)
        reservation.status = new_status
        reservation.save()

        # If guest seated and preordered food items exist, auto-create kitchen order
        if new_status == 'seated' and reservation.preorder_items:
            # Create live kitchen order
            pass

        return Response({'success': True, 'reservation': TableReservationSerializer(reservation).data})


class CustomerPortalView(APIView):
    """Retrieve full customer history, paid/unpaid orders, receipts, and loyalty."""
    def get(self, request):
        phone = request.query_params.get('phone', '').strip()
        if not phone:
            return Response({'error': 'Phone number required'}, status=status.HTTP_400_BAD_REQUEST)

        restaurant = get_default_restaurant()
        orders = Order.objects.filter(restaurant=restaurant, customer_phone__icontains=phone)
        receipts = PaymentReceipt.objects.filter(restaurant=restaurant, customer_phone__icontains=phone)
        reservations = TableReservation.objects.filter(restaurant=restaurant, customer_phone__icontains=phone)
        loyalty, _ = CustomerLoyalty.objects.get_or_create(
            restaurant=restaurant,
            phone=phone,
            defaults={'customer_name': orders.first().customer_name if orders.exists() else 'Valued Guest'}
        )

        return Response({
            'customerPhone': phone,
            'customerName': loyalty.customer_name,
            'loyalty': CustomerLoyaltySerializer(loyalty).data,
            'orders': OrderSerializer(orders, many=True).data,
            'receipts': PaymentReceiptSerializer(receipts, many=True).data,
            'reservations': TableReservationSerializer(reservations, many=True).data
        })
