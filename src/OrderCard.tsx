import { Link } from 'react-router'
import type { Order } from './data'
import { Badge, formatDate } from './ui'

export const OrderCard = ({ order: o }: { order: Order }) => (
  <li>
    <Link className="row" to={`/os/${o.id}`}>
      <span className="number">#{o.number}</span>
      <span className="grow">
        <strong>{o.customer_name}</strong>
        <span>{o.model}</span>
        <small>{o.defect}</small>
      </span>
      <span className="end"><Badge status={o.status} /><small>{formatDate(o.created_at)}</small></span>
    </Link>
  </li>
)
