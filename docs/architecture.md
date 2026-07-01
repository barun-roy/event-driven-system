# System Architecture

## Overview

This is an event-driven microservices architecture where services communicate asynchronously through Apache Kafka.

## Services

### API Gateway (Port 3000)
- Entry point for all client requests
- Routes HTTP requests to the appropriate backend service
- Forwards order and inventory commands to service endpoints
- Uses NestJS and Axios for internal service calls

### Order Service (Port 3001)
- Manages order lifecycle and persistence
- Creates new orders with status `CREATED`
- Uses an outbox pattern to publish events to Kafka
- Consumes `payment` and `inventory` events to update order state
- Emits `order` topic events with types `created`, `confirmed`, and `cancelled`

### Payment Service (background worker)
- Subscribes to `order` events and processes payment for newly created orders
- Emits `payment` events with types `success`, `failed`, and `refunded`
- Retries payment processing before declaring failure

### Inventory Service (Port 3002)
- Exposes inventory management APIs through the API gateway
- Consumes successful `payment` events to decrease stock
- Emits `inventory` events with types `updated` or `failed`
- Rejects inventory changes when product does not exist or stock is insufficient

### Notification Service (Port 3004)
- Consumes `payment` and `order` events
- Sends email notifications for payment and order state changes
- Reports payment success/failure, order confirmation, and order cancellation

## Order Workflow

1. Client → API Gateway: `POST /orders`
2. API Gateway forwards the request to Order Service
3. Order Service creates the order with status `CREATED`
4. Order Service writes an outbox event and publishes `order` topic event with type `created`
5. Payment Service consumes `order:created`
6. Payment Service processes payment and publishes `payment` topic event with type `success` or `failed`
7. Order Service consumes `payment:success` to set order status `PAYMENT_COMPLETED`
8. Inventory Service consumes `payment:success`
9. Inventory Service decreases stock for the order's `productId` and publishes `inventory:updated`, or publishes `inventory:failed` if stock is unavailable
10. Order Service consumes `inventory:updated` and updates order status to `COMPLETED`, then publishes `order:confirmed`
11. If inventory fails, Order Service triggers a refund flow by publishing `payment:refund`
12. Notification Service consumes payment and order events and sends the appropriate email

## Event Topics

| Topic | Producer | Consumer | Purpose |
|-------|----------|----------|---------|
| `order` | Order Service | Payment Service, Notification Service, Order Service | Order lifecycle events (`created`, `confirmed`, `cancelled`) |
| `payment` | Payment Service, Order Service | Inventory Service, Order Service, Notification Service | Payment lifecycle events (`success`, `failed`, `refunded`, `refund`) |
| `inventory` | Inventory Service | Order Service | Inventory lifecycle events (`updated`, `failed`) |

## Inventory API

The Inventory Service supports a create inventory endpoint via the API Gateway:
- `POST /inventory`
- body: `{ "productId": "...", "stock": number }`

This endpoint is used to seed or top up inventory before orders consume stock.

## Technology Stack

- **Runtime**: Node.js 18+
- **Message Broker**: Apache Kafka (Redpanda via Docker)
- **Database**: PostgreSQL
- **Cache**: Redis
- **Language**: TypeScript
- **Framework**: NestJS

## Deployment

Services are deployed as Docker containers using `docker-compose.yml`.

For local development:
- `docker compose up -d`
- or run individual services locally with `npm run start:dev` per service

For production, consider:
- Kubernetes orchestration
- Distributed tracing (Jaeger/Zipkin)
- Centralized logging (ELK Stack)
- Monitoring (Prometheus/Grafana)
