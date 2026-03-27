# BBURGER POS Architecture

## Surfaces

### POS

- Touch-first order builder
- Fast category and item selection
- Delivery customer details
- Cash and card checkout
- Instant send to kitchen

### KDS

- Single-station ticket board
- Timer-first kitchen cards
- Quick status changes
- Real-time queue updates

### Reports

- Daily sales totals
- Order type split
- Payment method split
- Best-selling items
- Cancelled orders

## Core entities

- menu_categories
- menu_items
- menu_item_options
- orders
- order_items
- order_item_options
- payments
- order_events

## Primary status flow

`new -> preparing -> ready -> completed`

Cancel path:

`new|preparing|ready -> cancelled`
