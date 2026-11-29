import json
from channels.generic.websocket import AsyncWebsocketConsumer


class KitchenOrderConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.room_group_name = 'restaurant_orders'
        await self.channel_layer.group_add(
            self.room_group_name,
            self.channel_name
        )
        await self.accept()

    async def disconnect(self, close_code):
        await self.channel_layer.group_discard(
            self.room_group_name,
            self.channel_name
        )

    async def receive(self, text_data):
        try:
            data = json.loads(text_data)
            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'order_event',
                    'event_type': data.get('type', 'ping'),
                    'data': data.get('data', {})
                }
            )
        except Exception:
            pass

    async def order_event(self, event):
        await self.send(text_data=json.dumps({
            'type': event['event_type'],
            'data': event['data']
        }))
