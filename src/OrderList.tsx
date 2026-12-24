import { Link } from 'react-router'
import type { Order } from './data'
import { Badge, formatDay } from './ui'

export function OrderList({ orders }: { orders: Order[] }) {
  if (!orders.length) return null
  return (
    <div className="list orders">
      <div className="head" aria-hidden="true"><span>Nº</span><span>Data</span><span>Cliente</span><span>Aparelho</span><span>Situação</span></div>
      <ul>
        {orders.map((o) => (
          <li key={o.id}>
            <Link className="row" to={`/os/${o.id}`}>
              <span className="number">#{o.number}</span>
              <span className="day">{formatDay(o.created_at)}</span>
              <strong className="who">{o.customer_name}</strong>
              <span className="what">{o.model}<small>{o.defect}</small></span>
              <Badge status={o.status} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
