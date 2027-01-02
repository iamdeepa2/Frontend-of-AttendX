import { EmptyState } from "../../components/ui";
import { initialsOf } from "../../lib/helpers";

export function Section({ title, action, children }) {
  return (
    <section className="admin-section">
      <div className="panel">
        <div className="panel-head">
          <h3>{title}</h3>
          {action}
        </div>
        <div className="panel-body">{children}</div>
      </div>
    </section>
  );
}

export function PersonCell({ name }) {
  return (
    <span className="person-cell">
      <span className="avatar avatar-soft person-avatar">{initialsOf(name)}</span>
      <span>{name}</span>
    </span>
  );
}

export function Chip({ children, tone = "" }) {
  return <span className={`chip ${tone}`}>{children}</span>;
}

export function Directory({ rows, columns, emptyTitle, emptyText, action }) {
  if (!rows.length) {
    return <EmptyState title={emptyTitle} text={emptyText} action={action} />;
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {columns.map(column => (
              <th key={column.key} className={column.className}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row.key ?? row.id ?? index}>
              {columns.map(column => (
                <td key={column.key} className={column.className}>
                  {column.render ? column.render(row) : row[column.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
