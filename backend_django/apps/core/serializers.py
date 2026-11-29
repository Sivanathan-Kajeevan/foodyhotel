from rest_framework import serializers
from decimal import Decimal
from .models import (
    Restaurant, StaffUser, Category, MenuItem, CustomizationGroup,
    CustomizationOption, DiningTable, Order, OrderLineItem, PaymentReceipt,
    RefundRecord, TableReservation, CustomerLoyalty
)


class CustomizationOptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomizationOption
        fields = ['id', 'name', 'price_delta', 'is_default']


class CustomizationGroupSerializer(serializers.ModelSerializer):
    options = CustomizationOptionSerializer(many=True, read_only=True)

    class Meta:
        model = CustomizationGroup
        fields = ['id', 'name', 'min_selection', 'max_selection', 'is_required', 'options']


class MenuItemSerializer(serializers.ModelSerializer):
    customization_groups = CustomizationGroupSerializer(many=True, read_only=True)

    class Meta:
        model = MenuItem
        fields = [
            'id', 'category', 'name', 'description', 'base_price',
            'image_url', 'is_available', 'is_featured', 'customization_groups'
        ]


class CategorySerializer(serializers.ModelSerializer):
    items = MenuItemSerializer(many=True, read_only=True)

    class Meta:
        model = Category
        fields = ['id', 'name', 'display_order', 'is_active', 'items']


class DiningTableSerializer(serializers.ModelSerializer):
    class Meta:
        model = DiningTable
        fields = ['id', 'table_number', 'capacity', 'qr_token', 'is_occupied']


class OrderLineItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderLineItem
        fields = [
            'id', 'menu_item', 'item_name', 'base_price', 'unit_price',
            'quantity', 'line_total', 'selected_customizations', 'special_instructions'
        ]


class OrderSerializer(serializers.ModelSerializer):
    items = OrderLineItemSerializer(many=True, read_only=True)

    class Meta:
        model = Order
        fields = [
            'id', 'restaurant', 'table', 'table_number', 'customer_name',
            'customer_phone', 'customer_email', 'order_notes', 'total_amount',
            'status', 'payment_status', 'payment_method', 'paid_at',
            'paid_amount', 'refunded_amount', 'assigned_chef', 'assigned_chef_name',
            'tracking_token', 'whatsapp_billing_status', 'final_bill_text',
            'created_at', 'updated_at', 'items'
        ]


class CreateOrderLineItemSerializer(serializers.Serializer):
    food_id = serializers.CharField(required=False)
    name = serializers.CharField()
    base_price = serializers.DecimalField(max_digits=10, decimal_places=2)
    quantity = serializers.IntegerField(min_value=1)
    selected_customizations = serializers.ListField(child=serializers.DictField(), default=list)
    special_instructions = serializers.CharField(required=False, allow_blank=True)


class CreateOrderSerializer(serializers.Serializer):
    table_number = serializers.CharField()
    customer_name = serializers.CharField()
    customer_phone = serializers.CharField()
    customer_email = serializers.EmailField(required=False, allow_blank=True)
    order_notes = serializers.CharField(required=False, allow_blank=True)
    items = CreateOrderLineItemSerializer(many=True)

    def validate_items(self, items):
        if not items:
            raise serializers.ValidationError("Order must contain at least one food item.")
        return items


class PaymentReceiptSerializer(serializers.ModelSerializer):
    class Meta:
        model = PaymentReceipt
        fields = '__all__'


class RefundRecordSerializer(serializers.ModelSerializer):
    class Meta:
        model = RefundRecord
        fields = '__all__'


class TableReservationSerializer(serializers.ModelSerializer):
    class Meta:
        model = TableReservation
        fields = '__all__'


class CustomerLoyaltySerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomerLoyalty
        fields = '__all__'


class StaffUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = StaffUser
        fields = ['id', 'username', 'email', 'role', 'phone', 'is_available', 'specialization']
