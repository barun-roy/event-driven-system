# System Architecture

## Overview

This is an event-driven microservices architecture where services communicate asynchronously through Apache Kafka.

## Services

### API Gateway (Port 3000)
- Entry point for all client requests
- Routes HTTP requests to appropriate services
- Handles authentication/authorization
- Aggregates responses from multiple services

### Order Service (Port 3001)
- Manages order lifecycle (create, update, cancel)
- Publishes events to the `order` topic
- Listens to `payment` and `inventory` topics
- Emits `order` topic events with type `confirmed` and `cancelled`

### Payment Service (Port 3002)
- Processes payment transactions
- Validates payment information
- Publishes events to the `payment` topic
- Handles payment failures, refunds, and retries

### Inventory Service (Port 3004)
- Manages product inventory
- Reserves inventory for orders
- Publishes events to the `inventory` topic
- Handles stock updates and failures

### Notification Service (Port 3003)
- Consumes events from `payment` and `order` topics
- Sends email notifications for payment and order state changes

## Data Flow Example: Order Creation

```
1. Client → API Gateway (POST /orders)
2. Order Service receives request → Creates order (PENDING state)
3. Order Service publishes an `order` topic event with type `created`
4. Payment Service subscribes → Processes payment
5. Payment Service publishes a `payment` topic event with type `success` or `failed`
6. Inventory Service subscribes → Reserves inventory
7. Inventory Service publishes an `inventory` topic event with type `updated` or `failed`
8. Order Service subscribes → Updates order to CONFIRMED and publishes an `order` topic event with type `confirmed`
9. Notification Service subscribes → Sends confirmation email to customer
```

## Event Topics

| Topic | Producer | Consumer | Purpose |
|-------|----------|----------|---------|
| order | Order Service | Payment, Notification, Order Service | Order lifecycle events (`created`, `confirmed`, `cancelled`) |
| payment | Payment Service, Order Service | Inventory, Order Service, Notification | Payment lifecycle events (`success`, `failed`, `refunded`, `refund`) |
| inventory | Inventory Service | Order Service, Notification | Inventory lifecycle events (`updated`, `failed`) |

## Technology Stack

- **Runtime**: Node.js 18+
- **Message Broker**: Apache Kafka
- **Database**: PostgreSQL
- **Cache**: Redis
- **Language**: TypeScript
- **Framework**: Express.js (API Gateway)

## Deployment

Services can be deployed independently as Docker containers. Use `docker-compose.yml` for local development.

For production, consider:
- Kubernetes orchestration
- Distributed tracing (Jaeger/Zipkin)
- Centralized logging (ELK Stack)
- Monitoring (Prometheus/Grafana)
