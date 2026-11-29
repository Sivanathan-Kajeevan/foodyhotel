from django.db import models
from django.contrib.auth.models import AbstractUser
from django.core.validators import MinValueValidator
from decimal import Decimal
import uuid


class Restaurant(models.Model):
    """Multi-tenant independent restaurant business."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=150)
    slug = models.SlugField(max_length=150, unique=True)
    tagline = models.CharField(max_length=255, default='Fresh & Delicious Dining')
    phone = models.CharField(max_length=30)
    address = models.TextField(blank=True)
    currency = models.CharField(max_length=10, default='Rs.')
    logo_url = models.CharField(max_length=500, blank=True)
    whatsapp_phone = models.CharField(max_length=30, blank=True)
    tax_rate = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal('0.00'))
    service_charge_rate = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal('0.00'))
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name


class StaffUser(AbstractUser):
    """Staff accounts with granular RBAC."""
    ROLES = [
        ('admin', 'Admin / Owner'),
        ('manager', 'Restaurant Manager'),
        ('head_chef', 'Head Chef / Kitchen Lead'),
        ('line_chef', 'Line Cook / Station Chef'),
        ('cashier', 'Cashier / Billing Staff'),
    ]
    restaurant = models.ForeignKey(Restaurant, on_delete=models.CASCADE, related_name='staff', null=True, blank=True)
    role = models.CharField(max_length=20, choices=ROLES, default='line_chef')
    phone = models.CharField(max_length=30, blank=True)
    is_available = models.BooleanField(default=True)
    specialization = models.CharField(max_length=100, blank=True)

    def __str__(self):
        return f"{self.username} ({self.get_role_display()})"


class Category(models.Model):
    restaurant = models.ForeignKey(Restaurant, on_delete=models.CASCADE, related_name='categories')
    name = models.CharField(max_length=100)
    display_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['display_order', 'name']
        verbose_name_plural = 'Categories'

    def __str__(self):
        return self.name


class MenuItem(models.Model):
    restaurant = models.ForeignKey(Restaurant, on_delete=models.CASCADE, related_name='menu_items')
    category = models.ForeignKey(Category, on_delete=models.SET_NULL, null=True, related_name='items')
    name = models.CharField(max_length=150)
    description = models.TextField(blank=True)
    base_price = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(Decimal('0.00'))])
    image_url = models.CharField(max_length=500, blank=True)
    is_available = models.BooleanField(default=True)
    is_featured = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} - {self.restaurant.currency} {self.base_price}"


class CustomizationGroup(models.Model):
    menu_item = models.ForeignKey(MenuItem, on_delete=models.CASCADE, related_name='customization_groups')
    name = models.CharField(max_length=100) # e.g. "Spicy Level", "Portion Size", "Paid Extras"
    min_selection = models.PositiveIntegerField(default=0)
    max_selection = models.PositiveIntegerField(default=1)
    is_required = models.BooleanField(default=False)

    def __str__(self):
        return f"{self.menu_item.name} - {self.name}"


class CustomizationOption(models.Model):
    group = models.ForeignKey(CustomizationGroup, on_delete=models.CASCADE, related_name='options')
    name = models.CharField(max_length=100) # e.g. "Extra Cheese", "Large Portion"
    price_delta = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    is_default = models.BooleanField(default=False)

    def __str__(self):
        return f"{self.name} (+{self.price_delta})"


class DiningTable(models.Model):
    restaurant = models.ForeignKey(Restaurant, on_delete=models.CASCADE, related_name='tables')
    table_number = models.CharField(max_length=20)
    capacity = models.PositiveIntegerField(default=4)
    qr_token = models.CharField(max_length=64, blank=True)
    is_occupied = models.BooleanField(default=False)

    class Meta:
        unique_together = ('restaurant', 'table_number')

    def __str__(self):
        return f"Table {self.table_number} ({self.restaurant.name})"


class Order(models.Model):
    STATUS_CHOICES = [
        ('New', 'New Order'),
        ('Accepted', 'Accepted'),
        ('Preparing', 'Preparing'),
        ('Ready', 'Ready to Serve'),
        ('Completed', 'Completed & Served'),
        ('Cancelled', 'Cancelled'),
    ]
    PAYMENT_STATUS = [
        ('unpaid', 'Unpaid'),
        ('paid', 'Paid'),
        ('partially_refunded', 'Partially Refunded'),
        ('refunded', 'Fully Refunded'),
    ]
    PAYMENT_METHOD = [
        ('cash', 'Cash'),
        ('card', 'Card POS'),
        ('online', 'Online Payment'),
        ('bank_transfer', 'Bank Transfer'),
    ]

    id = models.CharField(primary_key=True, max_length=50) # e.g. "FDY-1001"
    restaurant = models.ForeignKey(Restaurant, on_delete=models.CASCADE, related_name='orders')
    table = models.ForeignKey(DiningTable, on_delete=models.SET_NULL, null=True, blank=True)
    table_number = models.CharField(max_length=20)
    customer_name = models.CharField(max_length=150)
    customer_phone = models.CharField(max_length=30)
    customer_email = models.EmailField(blank=True)
    order_notes = models.TextField(blank=True)

    total_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='New')

    # Payment & Stored Receipt
    payment_status = models.CharField(max_length=25, choices=PAYMENT_STATUS, default='unpaid')
    payment_method = models.CharField(max_length=25, choices=PAYMENT_METHOD, blank=True)
    paid_at = models.DateTimeField(null=True, blank=True)
    paid_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    refunded_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))

    # Kitchen & Staff
    assigned_chef = models.ForeignKey(StaffUser, on_delete=models.SET_NULL, null=True, blank=True, related_name='assigned_orders')
    assigned_chef_name = models.CharField(max_length=150, blank=True)
    tracking_token = models.CharField(max_length=64, blank=True)

    # WhatsApp Billing (Sent only after served)
    whatsapp_billing_status = models.CharField(max_length=30, default='ready_to_send')
    whatsapp_billing_timestamp = models.DateTimeField(null=True, blank=True)
    final_bill_text = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Order #{self.id} - Table {self.table_number} ({self.status} / {self.payment_status})"


class OrderLineItem(models.Model):
    """Itemized order line with strict unit price formula."""
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='items')
    menu_item = models.ForeignKey(MenuItem, on_delete=models.SET_NULL, null=True, blank=True)
    item_name = models.CharField(max_length=150)
    base_price = models.DecimalField(max_digits=10, decimal_places=2)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2) # Base + All Selected Paid Customizations
    quantity = models.PositiveIntegerField(default=1)
    line_total = models.DecimalField(max_digits=10, decimal_places=2) # unit_price * quantity
    selected_customizations = models.JSONField(default=list, blank=True)
    special_instructions = models.TextField(blank=True)

    def calculate_line_total(self):
        self.line_total = self.unit_price * self.quantity
        return self.line_total


class PaymentReceipt(models.Model):
    """Immutable stored receipt for official customer billing."""
    id = models.CharField(primary_key=True, max_length=50) # e.g. "RCP-2026-0001"
    restaurant = models.ForeignKey(Restaurant, on_delete=models.CASCADE, related_name='receipts')
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='receipt_records')
    receipt_number = models.CharField(max_length=50, unique=True)
    customer_name = models.CharField(max_length=150)
    customer_phone = models.CharField(max_length=30)
    table_number = models.CharField(max_length=20)
    items_snapshot = models.JSONField(default=list)
    total_amount = models.DecimalField(max_digits=10, decimal_places=2)
    paid_amount = models.DecimalField(max_digits=10, decimal_places=2)
    payment_method = models.CharField(max_length=30)
    payment_status = models.CharField(max_length=25, default='paid')
    cashier_name = models.CharField(max_length=150, default='Staff Cashier')
    paid_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Receipt {self.receipt_number} - Order #{self.order_id}"


class RefundRecord(models.Model):
    """Financial audit trail for customer refunds."""
    id = models.CharField(primary_key=True, max_length=50) # e.g. "RFD-2026-0001"
    restaurant = models.ForeignKey(Restaurant, on_delete=models.CASCADE, related_name='refunds')
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='refund_records')
    receipt = models.ForeignKey(PaymentReceipt, on_delete=models.SET_NULL, null=True, blank=True)
    customer_name = models.CharField(max_length=150)
    customer_phone = models.CharField(max_length=30)
    original_amount = models.DecimalField(max_digits=10, decimal_places=2)
    refund_amount = models.DecimalField(max_digits=10, decimal_places=2)
    refund_reason = models.CharField(max_length=255)
    refund_method = models.CharField(max_length=30, default='cash')
    processed_by = models.CharField(max_length=150, default='Admin')
    processed_at = models.DateTimeField(auto_now_add=True)
    notes = models.TextField(blank=True)

    def __str__(self):
        return f"Refund #{self.id} for Order #{self.order_id} ({self.refund_amount})"


class TableReservation(models.Model):
    """Customer table reservation with optional food preordering."""
    STATUS_CHOICES = [
        ('pending', 'Pending Confirmation'),
        ('confirmed', 'Confirmed'),
        ('seated', 'Guest Seated'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
    ]
    id = models.CharField(primary_key=True, max_length=50) # e.g. "RSV-2026-0001"
    restaurant = models.ForeignKey(Restaurant, on_delete=models.CASCADE, related_name='reservations')
    customer_name = models.CharField(max_length=150)
    customer_phone = models.CharField(max_length=30)
    customer_email = models.EmailField(blank=True)
    reservation_date = models.DateField()
    reservation_time = models.CharField(max_length=10) # e.g. "19:30"
    guest_count = models.PositiveIntegerField(default=2)
    table = models.ForeignKey(DiningTable, on_delete=models.SET_NULL, null=True, blank=True)
    table_number = models.CharField(max_length=20, default='Table 01')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    preorder_items = models.JSONField(default=list, blank=True)
    preorder_subtotal = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    special_requests = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Reservation #{self.id} - {self.customer_name} ({self.reservation_date} {self.reservation_time})"


class CustomerLoyalty(models.Model):
    """Customer loyalty points and rewards tier."""
    TIER_CHOICES = [
        ('bronze', 'Bronze Member'),
        ('silver', 'Silver Member'),
        ('gold', 'Gold VIP'),
        ('platinum', 'Platinum Elite'),
    ]
    restaurant = models.ForeignKey(Restaurant, on_delete=models.CASCADE, related_name='loyalty_accounts')
    phone = models.CharField(max_length=30)
    customer_name = models.CharField(max_length=150, default='Valued Guest')
    points_balance = models.PositiveIntegerField(default=0)
    tier = models.CharField(max_length=20, choices=TIER_CHOICES, default='bronze')
    total_spent = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal('0.00'))
    last_visit = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('restaurant', 'phone')

    def award_points_for_payment(self, paid_amount):
        """1 Point per 100 LKR spent."""
        points = int(paid_amount // 100)
        self.points_balance += points
        self.total_spent += Decimal(str(paid_amount))
        # Recalculate tier
        if self.points_balance >= 500:
            self.tier = 'platinum'
        elif self.points_balance >= 250:
            self.tier = 'gold'
        elif self.points_balance >= 100:
            self.tier = 'silver'
        else:
            self.tier = 'bronze'
        self.save()
        return points
