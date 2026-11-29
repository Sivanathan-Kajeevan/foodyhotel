# FOODY – Production Commercial Restaurant Management Platform

## Production Python & Django Backend Specification

This directory contains the production-grade Python and Django implementation of the FOODY Restaurant Management & Smart Ordering Platform.

### Key Capabilities

1. **Multi-Restaurant SaaS Architecture**
   - Independent restaurant entities with tenant isolation (`Restaurant` model).
   - Custom branding, currency, tables, QR codes, staff roles, and menus.

2. **Accurate Customization Pricing Formula**
   - Unit Price = Base Food Price + Sum(Paid Customization Add-ons)
   - Line Total = Unit Price × Quantity
   - Grand Total = Sum(Line Totals) + Taxes + Service Charges - Discounts

3. **Commercial Payment & Stored Official Receipts**
   - One-click `POST /api/orders/<id>/pay` records cash, card, online, and bank payments.
   - Generates permanent, immutable receipts stored in `PaymentReceipt`.
   - Downloadable and printable receipts.

4. **Audit-Compliant Customer Refunds**
   - `POST /api/orders/<id>/refund` supports full or partial refunds.
   - Comprehensive reason logging, refund method tracking, and financial reconciliation.

5. **Customer Portal & Loyalty Rewards**
   - `GET /api/customer/portal/?phone=<phone>`
   - Displays real-time order history, Paid/Unpaid badges, and printable receipts.
   - 1 Loyalty Point per 100 LKR spent with automated tier progression (Bronze, Silver, Gold, Platinum).

6. **Table Reservations & Preorders**
   - Customer table booking with optional food preordering.
   - Admin management in Admin Dashboard (Confirm, Seat Guest, Cancel).
   - Auto-dispatches preorders to kitchen KDS when guest is seated.

7. **Real-Time Communication (Django Channels)**
   - WebSocket endpoints: `ws/orders/` and `ws/kitchen/`
   - Real-time updates to KDS chef tablets and customer live order tracking.

8. **Asynchronous Processing (Celery & Redis)**
   - Celery workers handle background WhatsApp delivery and nightly loyalty tier audits.

---

### Quick Start with Docker Compose

```bash
cd backend_django
docker-compose up --build
```

Access:
- REST API: `http://localhost:8000/api/`
- Swagger Docs: `http://localhost:8000/api/docs/`
- WebSocket Server: `ws://localhost:8000/ws/orders/`
- Django Admin: `http://localhost:8000/admin/`
