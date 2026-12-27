// Lets the rows of a list be dragged by their grip (`.grip`), with a finger or
// a mouse. `restack(list)` runs whenever two rows have changed places,
// `drop(order)` at the end, with the old positions in their new order.

const SLACK = 6; // px a finger may wander and still only tap

export function startReordering(root, { restack, drop }) {
  let drag = null;
  let dragged = false;

  root.addEventListener('pointerdown', (event) => {
    dragged = false;
    const grip = event.target.closest('.grip');
    if (!grip || !event.isPrimary || drag) return;
    const row = grip.closest('li');
    drag = { row, list: row.parentElement, y: event.clientY, before: [...row.parentElement.children] };
    grip.setPointerCapture(event.pointerId);
  });

  root.addEventListener('pointermove', (event) => {
    if (!drag || !event.isPrimary) return;
    const { row, list } = drag;
    const way = () => event.clientY - drag.y;
    if (!dragged && Math.abs(way()) < SLACK) return;
    dragged = true;
    row.classList.add('dragging');
    // The others step aside. The row itself must stay in the page, or it would
    // lose the finger.
    for (let next; (next = row.nextElementSibling) && way() > next.offsetHeight / 2;) {
      drag.y += next.offsetHeight;
      row.before(next);
      restack(list);
    }
    for (let previous; (previous = row.previousElementSibling) && -way() > previous.offsetHeight / 2;) {
      drag.y -= previous.offsetHeight;
      row.after(previous);
      restack(list);
    }
    row.style.transform = `translateY(${way()}px)`;
  });

  const finish = () => {
    if (!drag) return;
    const { list, before } = drag;
    drag = null;
    if (dragged) drop([...list.children].map((row) => before.indexOf(row)));
  };
  root.addEventListener('pointerup', finish);
  root.addEventListener('pointercancel', finish);

  // A drag may end with a click on the grip. It is not a tap.
  root.addEventListener('click', (event) => {
    if (dragged && event.target.closest('.grip')) event.stopPropagation();
  });
}
