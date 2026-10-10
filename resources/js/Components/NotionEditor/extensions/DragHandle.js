import {Extension} from '@tiptap/core';
import {Plugin, PluginKey} from '@tiptap/pm/state';

const dragHandleKey = new PluginKey('notionDragHandle');

const blockAtPos = (doc, pos) => {
    let $pos;
    try {$pos = doc.resolve(pos);} catch (e) {return null;}
    if ($pos.depth < 1) return null;
    const start = $pos.before(1);
    const node = $pos.node(1);
    return {pos: start, node, end: start + node.nodeSize};
};

const blockAtCoords = (view, x, y) => {
    const coords = view.posAtCoords({left: x, top: y});
    if (!coords) return null;
    return blockAtPos(view.state.doc, coords.pos);
};

const moveBlock = (view, from, to) => {
    const state = view.state;
    const draggedNode = state.doc.nodeAt(from);
    if (!draggedNode) return false;
    const size = draggedNode.nodeSize;
    if (to >= from && to < from + size) return false;
    let insertAt = to;
    if (insertAt > from) insertAt -= size;
    if (insertAt < 0) insertAt = 0;
    const tr = state.tr;
    tr.delete(from, from + size);
    tr.insert(insertAt, draggedNode);
    view.dispatch(tr);
    view.focus();
    return true;
};

export const DragHandle = Extension.create({
    name: 'dragHandle',

    addOptions() {
        return {
            handleLeft: 2,
            yOffset: 4,
        };
    },

    addProseMirrorPlugins() {
        const editor = this.editor;
        const options = this.options;

        let container = null;
        let addBtn = null;
        let dragBtn = null;
        let wrapper = null;
        let view = null;
        let draggedFrom = null;
        let isDraggingBlock = false;
        let currentPos = null;
        let mouseInside = false;
        let hoverBlock = null;

        const positionAt = (blockPos) => {
            if (!container || !wrapper || !view) return;
            const dom = view.nodeDOM(blockPos);
            if (!dom || !dom.getBoundingClientRect) {
                container.style.display = 'none';
                return;
            }
            const r = dom.getBoundingClientRect();
            const wr = wrapper.getBoundingClientRect();
            container.style.top = r.top - wr.top + options.yOffset + 'px';
            container.style.left = options.handleLeft + 'px';
            container.style.display = 'flex';
        };

        const updateHandle = () => {
            if (isDraggingBlock || !container || !view) return;
            const state = view.state;
            const isFocused = view.hasFocus && view.hasFocus();
            let block = null;

            if (mouseInside) {
                block = hoverBlock;
            } else if (isFocused) {
                block = blockAtPos(state.doc, state.selection.from);
            }

            if (!block) {
                container.style.display = 'none';
                currentPos = null;
                return;
            }
            currentPos = block.pos;
            positionAt(block.pos);
        };

        const isInsideHandle = (el) => {
            if (!container) return false;
            return el === container || container.contains(el);
        };

        const onMove = (event) => {
            if (isDraggingBlock || !wrapper || !view) return;
            if (isInsideHandle(event.target)) return;
            mouseInside = true;
            hoverBlock = blockAtCoords(view, event.clientX, event.clientY);
            updateHandle();
        };

        const onLeave = () => {
            mouseInside = false;
            hoverBlock = null;
            updateHandle();
        };

        const onDragOver = (event) => {
            if (isDraggingBlock) event.preventDefault();
        };

        const onAddClick = (event) => {
            event.preventDefault();
            event.stopPropagation();
            let pos = currentPos;
            if (pos == null) {
                const sel = editor.state.selection;
                const block = blockAtPos(editor.state.doc, sel.from);
                if (!block) return;
                pos = block.pos;
            }
            const blockNode = editor.state.doc.nodeAt(pos);
            if (!blockNode) return;
            const endPos = pos + blockNode.nodeSize;
            editor
                .chain()
                .focus()
                .insertContentAt(endPos, {
                    type: 'paragraph',
                    content: [{type: 'text', text: '/'}],
                })
                .setTextSelection(endPos + 2)
                .run();
        };

        const onDragStart = (event) => {
            if (currentPos == null) {
                event.preventDefault();
                return;
            }
            draggedFrom = currentPos;
            isDraggingBlock = true;
            if (event.dataTransfer) {
                event.dataTransfer.effectAllowed = 'move';
                try {
                    event.dataTransfer.setData('application/x-notion-block', String(currentPos));
                    event.dataTransfer.setData('text/plain', '');
                } catch (e) { /* ignore */ }
            }
            container.style.display = 'none';
        };

        const onDropOnWrapper = (event) => {
            if (!isDraggingBlock || draggedFrom == null || !view) return;
            event.preventDefault();
            event.stopPropagation();
            const target = blockAtCoords(view, event.clientX, event.clientY);
            if (target) {
                const targetNode = target.node;
                let insertAt = target.pos;
                if (targetNode) {
                    const dom = view.nodeDOM(target.pos);
                    if (dom && dom.getBoundingClientRect) {
                        const r = dom.getBoundingClientRect();
                        if (event.clientY > r.top + r.height / 2) {
                            insertAt = target.pos + targetNode.nodeSize;
                        }
                    }
                }
                moveBlock(view, draggedFrom, insertAt);
            }
            isDraggingBlock = false;
            draggedFrom = null;
            container.style.display = 'none';
            setTimeout(() => updateHandle(), 0);
        };

        const onDragEnd = () => {
            isDraggingBlock = false;
            draggedFrom = null;
            container.style.display = 'none';
            setTimeout(() => updateHandle(), 0);
        };

        const onFocus = () => updateHandle();
        const onBlur = () => {
            if (!mouseInside) {
                container.style.display = 'none';
                currentPos = null;
            }
        };

        return [
            new Plugin({
                key: dragHandleKey,
                view(editorView) {
                    view = editorView;

                    container = document.createElement('div');
                    container.className = 'notion-drag-handle';
                    container.setAttribute('contenteditable', 'false');
                    container.style.display = 'none';
                    container.style.position = 'absolute';
                    container.style.zIndex = '50';

                    addBtn = document.createElement('button');
                    addBtn.type = 'button';
                    addBtn.className = 'notion-handle-btn notion-add-btn';
                    addBtn.innerHTML = '<i class="fa-solid fa-plus"></i>';
                    addBtn.title = 'Blok ekle';
                    addBtn.addEventListener('click', onAddClick);
                    addBtn.addEventListener('mousedown', (e) => e.preventDefault());

                    dragBtn = document.createElement('button');
                    dragBtn.type = 'button';
                    dragBtn.className = 'notion-handle-btn notion-drag-btn';
                    dragBtn.title = 'Taşı';
                    dragBtn.setAttribute('draggable', 'true');
                    dragBtn.innerHTML = '<i class="fa-solid fa-grip-vertical"></i>';
                    dragBtn.addEventListener('dragstart', onDragStart);
                    dragBtn.addEventListener('dragend', onDragEnd);

                    container.appendChild(addBtn);
                    container.appendChild(dragBtn);

                    wrapper = view.dom.parentNode;
                    if (wrapper) {
                        const style = getComputedStyle(wrapper);
                        if (style.position === 'static') wrapper.style.position = 'relative';
                        wrapper.appendChild(container);
                        wrapper.addEventListener('mousemove', onMove);
                        wrapper.addEventListener('mouseleave', onLeave);
                        wrapper.addEventListener('dragover', onDragOver);
                        wrapper.addEventListener('drop', onDropOnWrapper);
                    }
                    view.dom.addEventListener('focus', onFocus);
                    view.dom.addEventListener('blur', onBlur);

                    return {
                        update() {
                            updateHandle();
                        },
                        destroy() {
                            if (view) {
                                view.dom.removeEventListener('focus', onFocus);
                                view.dom.removeEventListener('blur', onBlur);
                            }
                            if (addBtn) {
                                addBtn.removeEventListener('click', onAddClick);
                                addBtn.remove();
                                addBtn = null;
                            }
                            if (dragBtn) {
                                dragBtn.removeEventListener('dragstart', onDragStart);
                                dragBtn.removeEventListener('dragend', onDragEnd);
                                dragBtn.remove();
                                dragBtn = null;
                            }
                            if (container) {
                                container.remove();
                                container = null;
                            }
                            if (wrapper) {
                                wrapper.removeEventListener('mousemove', onMove);
                                wrapper.removeEventListener('mouseleave', onLeave);
                                wrapper.removeEventListener('dragover', onDragOver);
                                wrapper.removeEventListener('drop', onDropOnWrapper);
                                wrapper = null;
                            }
                            view = null;
                        },
                    };
                },
                props: {
                    handleDrop(view, event) {
                        if (!isDraggingBlock || draggedFrom == null) return false;
                        const target = blockAtCoords(view, event.clientX, event.clientY);
                        if (!target) {
                            isDraggingBlock = false;
                            draggedFrom = null;
                            return true;
                        }
                        const targetNode = target.node;
                        let insertAt = target.pos;
                        if (targetNode) {
                            const dom = view.nodeDOM(target.pos);
                            if (dom && dom.getBoundingClientRect) {
                                const r = dom.getBoundingClientRect();
                                if (event.clientY > r.top + r.height / 2) {
                                    insertAt = target.pos + targetNode.nodeSize;
                                }
                            }
                        }
                        moveBlock(view, draggedFrom, insertAt);
                        isDraggingBlock = false;
                        draggedFrom = null;
                        return true;
                    },
                },
            }),
        ];
    },
});
