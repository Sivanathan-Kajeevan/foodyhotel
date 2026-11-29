from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import OrderViewSet, TableReservationViewSet, CustomerPortalView

router = DefaultRouter()
router.register(r'orders', OrderViewSet, basename='order')
router.register(r'reservations', TableReservationViewSet, basename='reservation')

urlpatterns = [
    path('', include(router.urls)),
    path('customer/portal/', CustomerPortalView.as_view(), name='customer-portal'),
]
