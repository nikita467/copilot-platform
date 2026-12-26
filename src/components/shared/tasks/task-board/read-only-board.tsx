import type { TaskBoardColumn } from "@/modules/tasks/types";

import { BoardCardView } from "./board-card-view";
import { BoardColumnView, BoardRegion } from "./board-column-view";

/** Та же доска для роли без права менять задачи: без перетаскивания, меню и подсказок о них. */
export function ReadOnlyBoard({ columns }: { columns: TaskBoardColumn[] }) {
  return (
    <BoardRegion>
      {columns.map((column) => (
        <BoardColumnView
          key={column.status}
          column={column}
          renderCard={(task) => <BoardCardView task={task} />}
        />
      ))}
    </BoardRegion>
  );
}
