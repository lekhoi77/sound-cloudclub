"use client";

import { Marquee } from "./Marquee";
import { useRef, useState } from "react";
import {
  DndContext,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { ArrowLineUp, FastForward, XCircle } from "@phosphor-icons/react";
import { useParty } from "@/lib/store";
import type { QueueItem } from "@/lib/types";

type Mode = "stage" | "full";

/**
 * Danh sách hàng chờ.
 * - Bấm vào bài để mở Jump / Remove.
 * - Giữ một bài (điện thoại) hoặc kéo chuột (máy tính) để đổi thứ tự.
 */
export function QueueList({ mode }: { mode: Mode }) {
  const { state, jumpSong, removeSong, moveSong } = useParty();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const justDragged = useRef(false);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 280, tolerance: 8 } }),
  );

  const items = state.queue;
  const ids = items.map((q) => q.id);
  const activeIndex = activeId ? ids.indexOf(activeId) : -1;
  const overIndex = overId ? ids.indexOf(overId) : -1;
  const moving = activeIndex >= 0 && overIndex >= 0 && overIndex !== activeIndex;

  function onDragStart(e: DragStartEvent) {
    setActiveId(String(e.active.id));
    setOverId(String(e.active.id));
    setExpandedId(null);
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(15);
  }
  function onDragOver(e: DragOverEvent) {
    setOverId(e.over ? String(e.over.id) : null);
  }
  function onDragEnd(e: DragEndEvent) {
    const from = ids.indexOf(String(e.active.id));
    const to = e.over ? ids.indexOf(String(e.over.id)) : -1;
    if (from >= 0 && to >= 0 && from !== to) moveSong(String(e.active.id), to);
    finishDrag();
  }
  function finishDrag() {
    setActiveId(null);
    setOverId(null);
    justDragged.current = true;
    setTimeout(() => (justDragged.current = false), 80);
  }

  if (items.length === 0) {
    return <p className="queue-empty">Queue is empty. Tap Add song to pick one.</p>;
  }

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={finishDrag}
      >
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <ol className="queue" aria-label="Queue">
            {items.map((item, i) => (
              <Row
                key={item.id}
                item={item}
                index={i}
                mode={mode}
                expanded={expandedId === item.id}
                dragging={activeId === item.id}
                dimmed={activeId !== null && activeId !== item.id}
                lineTop={moving && overIndex < activeIndex && i === overIndex}
                lineBottom={moving && overIndex > activeIndex && i === overIndex}
                onToggle={() => {
                  if (justDragged.current) return;
                  setExpandedId((cur) => (cur === item.id ? null : item.id));
                }}
                onJump={() => {
                  jumpSong(item.id);
                  setExpandedId(null);
                }}
                onRemove={() => {
                  removeSong(item.id);
                  setExpandedId(null);
                }}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
      <p className="queue-hint">Tap a song for options. Hold and drag to reorder.</p>
    </>
  );
}

function Row(props: {
  item: QueueItem;
  index: number;
  mode: Mode;
  expanded: boolean;
  dragging: boolean;
  dimmed: boolean;
  lineTop: boolean;
  lineBottom: boolean;
  onToggle: () => void;
  onJump: () => void;
  onRemove: () => void;
}) {
  const { item, index, mode, expanded, dragging, dimmed } = props;
  const { setNodeRef, listeners, transform, transition } = useSortable({ id: item.id });
  const isNext = index === 0;

  // Chỉ bài đang kéo mới di chuyển theo tay; các bài khác đứng yên và có vạch trắng báo chỗ thả.
  const style: React.CSSProperties = dragging && transform
    ? { transform: `translate3d(0, ${Math.round(transform.y)}px, 0)`, transition }
    : {};

  const cls = ["q-item", dragging && "q-item--dragging", dimmed && "q-item--dim"]
    .filter(Boolean)
    .join(" ");

  return (
    <li ref={setNodeRef} className={cls} style={style} {...listeners}>
      {props.lineTop && <span className="q-item__drop q-item__drop--top" aria-hidden="true" />}
      <div className="q-item__row">
        <button
          type="button"
          className="q-item__info"
          aria-expanded={expanded}
          onClick={props.onToggle}
        >
          <span className="q-item__title">
            <span>{index + 1}.</span>
            <Marquee text={item.title} lines={2} />
          </span>
          <span className="q-item__by">By {item.addedBy}</span>
        </button>
        {isNext ? (
          <span className="q-item__next">Next</span>
        ) : (
          mode === "stage" &&
          !expanded && (
            <button type="button" className="btn btn--text" onClick={props.onJump}>
              <FastForward size={16} />
              Jump
            </button>
          )
        )}
      </div>
      {expanded && (
        <div className="q-item__actions">
          {!isNext ? (
            <button type="button" className="btn btn--text" onClick={props.onJump}>
              <ArrowLineUp size={16} />
              Jump
            </button>
          ) : (
            <span />
          )}
          <button type="button" className="btn btn--text btn--danger" onClick={props.onRemove}>
            <XCircle size={16} />
            Remove
          </button>
        </div>
      )}
      {props.lineBottom && <span className="q-item__drop q-item__drop--bottom" aria-hidden="true" />}
    </li>
  );
}
