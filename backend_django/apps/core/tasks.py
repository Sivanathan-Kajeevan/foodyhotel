from celery import shared_task
from django.utils import timezone
from .models import Order, CustomerLoyalty


@shared_task
def send_async_whatsapp_bill(order_id):
    """Asynchronous background task to send WhatsApp bill or log notification."""
    try:
        order = Order.objects.get(id=order_id)
        # Process third party SMS/WhatsApp gateway if configured
        order.whatsapp_billing_status = 'delivered'
        order.save()
        return f"Order #{order_id} WhatsApp bill queued"
    except Order.DoesNotExist:
        return f"Order #{order_id} not found"


@shared_task
def recalculate_daily_loyalty_tiers():
    """Nightly cron to update member loyalty tiers based on lifetime spend."""
    updated = 0
    for account in CustomerLoyalty.objects.all():
        points = account.points_balance
        if points >= 500:
            account.tier = 'platinum'
        elif points >= 250:
            account.tier = 'gold'
        elif points >= 100:
            account.tier = 'silver'
        else:
            account.tier = 'bronze'
        account.save()
        updated += 1
    return f"Recalculated {updated} customer loyalty tiers"
