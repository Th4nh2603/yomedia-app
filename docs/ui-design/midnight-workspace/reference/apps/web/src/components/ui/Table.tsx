import type { ComponentPropsWithoutRef, Key, ReactNode } from "react";
import "./ui.css";
import { Alert } from "./Alert";

export type TableColumn<Row> = {
  key: string;
  header: ReactNode;
  render: (row: Row) => ReactNode;
  className?: string;
};

export type TableProps<Row> = Omit<ComponentPropsWithoutRef<"table">, "children"> & {
  columns: readonly TableColumn<Row>[];
  data: readonly Row[];
  getRowKey: (row: Row) => Key;
  caption: string;
  emptyMessage?: ReactNode;
};

export function Table<Row>({ columns, data, getRowKey, caption, emptyMessage = "No results found.", className = "", ...props }: TableProps<Row>) {
  return (
    <>
      <div className="ui-table-scroll">
        <table className={`ui-table ${className}`} {...props}>
          <caption className="ui-sr-only">{caption}</caption>
          <thead>
            <tr>{columns.map(column => <th key={column.key} scope="col">{column.header}</th>)}</tr>
          </thead>
          <tbody>
            {data.map(row => (
              <tr key={getRowKey(row)}>
                {columns.map(column => <td key={column.key} className={column.className}>{column.render(row)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data.length === 0 && <Alert variant="info">{emptyMessage}</Alert>}
    </>
  );
}
