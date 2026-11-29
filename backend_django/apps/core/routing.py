from django.urls import re_path
from . import consumers

websocket_urlpatterns = [
    re_path(r'ws/orders/$', consumers.KitchenOrderConsumer.as_asgi()),
    re_path(r'ws/kitchen/$', consumers.KitchenOrderConsumer.as_asgi()),
]
