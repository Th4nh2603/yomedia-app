# Shared UI components

Import components directly from their files. Each imports `ui.css`, so they can be used outside the workspace. Theme colors use CSS variables with dark-mode defaults.

- `Button`: standard button props, including `onClick`, `disabled`, `aria-*`, and React 19 `ref`. Variants: `primary`, `secondary` (default), `ghost`. Defaults to `type="button"`; use `type="submit"` in forms.
- `Card`: a section container accepting standard section props and children.
- `CardHeader`: `title`, optional `subtitle`, and optional `action` content.
- `Alert`: `variant` (`info`, `warning`, `error`), optional `title`, content in `children`, optional `onClose` and `closeLabel`. Blue means information or success, yellow means caution, red means error. Supports dark/light mode. Info and warning default to `role="status"`; errors use `role="alert"`. Closing is controlled by the parent, which clears or hides the message in `onClose`.
- `StatCard`: `title`, `value`, optional `icon`, `change`, `comparison`, and decorative `chart`. Tones: `purple` (default), `blue`, `cyan`.
- `Table<Row>`: typed `columns`, `data`, `getRowKey`, required accessible `caption`, and optional `emptyMessage`. Each column provides `key`, `header`, `render(row)`, and optional cell `className`. Row keys must be unique and stable. Horizontal overflow is handled by the component.

```tsx
import { Alert } from "./components/ui/Alert";

<Alert variant="info" title="Saved">Your preferences have been saved.</Alert>
<Alert variant="warning" title="Please check">Your system may reduce animations.</Alert>
<Alert variant="error" title="Unable to save" onClose={() => setError("")}>
  {error}
</Alert>
```

```tsx
import { Button } from "./components/ui/Button";
import { Card, CardHeader } from "./components/ui/Card";
import { Table } from "./components/ui/Table";
import type { TableColumn } from "./components/ui/Table";

type Member = { id: string; name: string };

const columns: TableColumn<Member>[] = [
  { key: "name", header: "Name", render: member => member.name },
];

function Members({ members, onRefresh, loading }: {
  members: Member[];
  onRefresh: () => void;
  loading: boolean;
}) {
  return (
    <Card>
      <CardHeader
        title="Members"
        action={<Button onClick={onRefresh} disabled={loading}>Refresh</Button>}
      />
      <Table
        caption="Workspace members"
        columns={columns}
        data={members}
        getRowKey={member => member.id}
        emptyMessage="No members yet."
      />
    </Card>
  );
}
```
