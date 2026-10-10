import {Node, mergeAttributes} from '@tiptap/core';
import {Plugin, PluginKey} from '@tiptap/pm/state';

export const CALLOUT_TYPES = [
    {type: 'info', emoji: '💡', label: 'Bilgi'},
    {type: 'warning', emoji: '⚠️', label: 'Uyarı'},
    {type: 'success', emoji: '✅', label: 'Başarılı'},
    {type: 'danger', emoji: '❌', label: 'Hata'},
];

const getInitial = (attrs) => {
    if (attrs?.type && attrs?.emoji) return attrs;
    const fallback = CALLOUT_TYPES[0];
    return {type: attrs?.type || fallback.type, emoji: attrs?.emoji || fallback.emoji};
};

export const Callout = Node.create({
    name: 'callout',
    group: 'block',
    content: 'block+',
    defining: true,
    isolating: true,

    addAttributes() {
        return {
            type: {default: 'info'},
            emoji: {default: '💡'},
        };
    },

    parseHTML() {
        return [{tag: 'div[data-callout]'}];
    },

    renderHTML({node, HTMLAttributes}) {
        const type = node.attrs.type || 'info';
        const emoji = node.attrs.emoji || '💡';
        return [
            'div',
            mergeAttributes(HTMLAttributes, {
                'data-callout': '',
                'data-type': type,
                class: `notion-callout notion-callout-${type}`,
            }),
            ['div', {
                class: 'notion-callout-emoji',
                contenteditable: 'false',
                'data-callout-emoji': '',
                title: 'Tipini değiştirmek için tıkla',
            }, emoji],
            ['div', {class: 'notion-callout-content'}, 0],
        ];
    },

    addCommands() {
        return {
            insertCallout:
                (attrs = {}) =>
                ({commands}) =>
                    commands.insertContent({
                        type: 'callout',
                        attrs: getInitial(attrs),
                        content: [{type: 'paragraph'}],
                    }),
            setCalloutType:
                (attrs) =>
                ({commands}) =>
                    commands.updateAttributes('callout', attrs),
        };
    },

    addProseMirrorPlugins() {
        const editor = this.editor;
        return [
            new Plugin({
                key: new PluginKey('calloutClick'),
                props: {
                    handleClick(view, _pos, event) {
                        const target = event.target;
                        if (!target || !target.closest) return false;
                        const emojiEl = target.closest('[data-callout-emoji]');
                        if (!emojiEl) return false;

                        let nodePos = _pos;
                        try {
                            nodePos = view.posAtDOM(emojiEl, 0);
                        } catch (e) {
                            return false;
                        }

                        let $pos;
                        try {$pos = view.state.doc.resolve(nodePos);} catch (e) {return false;}

                        for (let depth = $pos.depth; depth > 0; depth--) {
                            const node = $pos.node(depth);
                            if (node.type.name === 'callout') {
                                const current = node.attrs.type || 'info';
                                const idx = CALLOUT_TYPES.findIndex((t) => t.type === current);
                                const next = CALLOUT_TYPES[(idx + 1) % CALLOUT_TYPES.length];
                                editor
                                    .chain()
                                    .focus()
                                    .setCalloutType({type: next.type, emoji: next.emoji})
                                    .run();
                                return true;
                            }
                        }
                        return false;
                    },
                },
            }),
        ];
    },
});