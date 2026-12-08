import type { ComponentPropsWithoutRef, Key, ReactNode } from "react";
import { Alert } from "./Alert";
import { uiStyles } from "./uiStyles";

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
      <div className={uiStyles.uiTableScroll}>
        <table className={`${uiStyles.uiTable} ${className}`} {...props}>
          <caption className={uiStyles.uiSrOnly}>{caption}</caption>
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
