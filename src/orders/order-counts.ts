// Both the sidebar and dashboard link to exact status filters. completedCount is an aggregate.
export const orderCountColumns = [
  `COUNT(DISTINCT CASE WHEN order.status = 'PENDING' THEN order.id END) AS pendingCount`,
  `COUNT(DISTINCT CASE WHEN order.status = 'PROCESSING' THEN order.id END) AS packagingCount`,
  `COUNT(DISTINCT CASE WHEN order.status = 'DISPATCHED' THEN order.id END) AS outOfDeliveryCount`,
  `COUNT(DISTINCT CASE WHEN order.status = 'FAILED_TO_DELIVER' THEN order.id END) AS failedToDeliverCount`,
  `COUNT(DISTINCT CASE WHEN order.status = 'RETURNED' THEN order.id END) AS returnCount`,
  `COUNT(DISTINCT CASE WHEN order.status = 'CANCELED' THEN order.id END) AS canceledCount`,
  `COUNT(DISTINCT CASE WHEN order.status = 'DELIVERED' THEN order.id END) AS deliveredCount`,
  `COUNT(DISTINCT CASE WHEN order.status IN ('DELIVERED', 'HAND_OVER') THEN order.id END) AS completedCount`,
  `COUNT(DISTINCT CASE WHEN order.status = 'CONFIRMED' THEN order.id END) AS confirmedCount`,
  `COUNT(DISTINCT CASE WHEN order.status = 'HAND_OVER' THEN order.id END) AS handOverCount`,
  `COUNT(DISTINCT CASE WHEN order.status = 'DELIVERY_NOT_COMPLETE' THEN order.id END) AS deliveryNotCompleteCount`,
  `COUNT(DISTINCT order.id) AS totalOrderCount`,
];
