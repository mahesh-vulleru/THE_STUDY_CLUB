# API Documentation

Base URL: `/api/v1` (Swagger UI available at `/api/v1/docs`).

## Endpoints
- `GET /api/v1/health`
- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/logout`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/forgot-password`
- `POST /api/v1/auth/reset-password`
- `GET /api/v1/users/me`
- `PATCH /api/v1/users/me`
- `GET /api/v1/spaces`
- `GET /api/v1/memberships`
- `GET /api/v1/events`


---

## Café Overview API

### `GET /api/v1/cafe/overview?from=&to=`

Returns aggregated café dashboard metrics computed strictly from real database records (`Payment`, `AuditLog`, `Notification`).

- **Authentication:** Required (`Authorization: Bearer <accessToken>`)
- **Authorized Roles:** `SUPER_ADMIN`, `ADMIN`, `MANAGER`, `STAFF`
- **Query Parameters:**
  - `from` (optional): ISO 8601 or `YYYY-MM-DD` start date (defaults to 6 days before today)
  - `to` (optional): ISO 8601 or `YYYY-MM-DD` end date (defaults to today)
  - Returns `400` if dates are invalid or `from > to`.
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Café overview retrieved successfully",
    "data": {
      "range": { "from": "2026-12-22", "to": "2026-12-28" },
      "kpis": {
        "todayTotalSales": 400,
        "todayTotalOrders": 3,
        "pendingOrders": 1,
        "completedOrders": 2,
        "averageOrderValue": 200,
        "lowStockItemsCount": 0,
        "lowStockSupported": false
      },
      "salesTrend": [{ "date": "2026-12-28", "sales": 400, "orders": 3 }],
      "recentOrders": [],
      "popularItems": [],
      "lowStockAlerts": [],
      "recentActivity": [],
      "dependencies": {
        "inventoryModelAvailable": false,
        "menuItemsModelAvailable": false,
        "cafeOrderModelAvailable": false,
        "notes": []
      }
    }
  }
  ```
- **Frontend Route:** `/dashboard/cafe` (`CafeOverviewDashboard.tsx`)
