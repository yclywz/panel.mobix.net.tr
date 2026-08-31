import {Extension} from '@tiptap/core';
import {Suggestion} from '@tiptap/suggestion';
import {VueRenderer} from '@tiptap/vue-3';
import SlashMenu from '@/Components/NotionEditor/menus/SlashMenu.vue';

export const CATEGORIES = {
    STYLE: {id: 'style', label: 'Style'},
    LIST: {id: 'list', label: 'List'},
    MEDIA: {id: 'media', label: 'Media'},
    ADVANCED: {id: 'advanced', label: 'Advanced'},
};

export const COMMANDS = [
    {title: 'Text', desc: 'Just start writing with plain text.', icon: 'fa-regular fa-font-case', category: 'style', k: ['text', 'metin', 'paragraph', 'p'], cmd: ({editor, range}) => editor.chain().focus().deleteRange(range).setParagraph().run()},
    {title: 'Heading 1', desc: 'Big section heading.', icon: 'fa-solid fa-h', category: 'style', k: ['h1', 'heading', 'başlık', 'title'], a: ['#'], cmd: ({editor, range}) => editor.chain().focus().deleteRange(range).setNode('heading', {level: 1}).run()},
    {title: 'Heading 2', desc: 'Medium section heading.', icon: 'fa-solid fa-h', category: 'style', k: ['h2', 'heading', 'başlık'], a: ['##'], cmd: ({editor, range}) => editor.chain().focus().deleteRange(range).setNode('heading', {level: 2}).run()},
    {title: 'Heading 3', desc: 'Small section heading.', icon: 'fa-solid fa-h', category: 'style', k: ['h3', 'heading', 'başlık'], a: ['###'], cmd: ({editor, range}) => editor.chain().focus().deleteRange(range).setNode('heading', {level: 3}).run()},
    {title: 'To-do list', desc: 'Track tasks with a checkbox.', icon: 'fa-regular fa-square-check', category: 'list', k: ['todo', 'task', 'görev', 'checklist', 'yapılacak'], a: ['[]'], cmd: ({editor, range}) => editor.chain().focus().deleteRange(range).toggleTaskList().run()},
    {title: 'Bullet List', desc: 'Create a simple bullet list.', icon: 'fa-solid fa-list-ul', category: 'list', k: ['bullet', 'list', 'madde', 'ul'], a: ['-'], cmd: ({editor, range}) => editor.chain().focus().deleteRange(range).toggleBulletList().run()},
    {title: 'Numbered List', desc: 'Create an ordered list.', icon: 'fa-solid fa-list-ol', category: 'list', k: ['numbered', 'ordered', 'list', 'numara', 'ol'], a: ['1.'], cmd: ({editor, range}) => editor.chain().focus().deleteRange(range).toggleOrderedList().run()},
    {title: 'Quote', desc: 'Capture a quote.', icon: 'fa-solid fa-quote-right', category: 'style', k: ['quote', 'alıntı', 'blockquote'], a: ['>'], cmd: ({editor, range}) => editor.chain().focus().deleteRange(range).setBlockquote().run()},
    {title: 'Code', desc: 'Capture a code snippet.', icon: 'fa-solid fa-code', category: 'advanced', k: ['code', 'kod', 'pre'], a: ['```'], cmd: ({editor, range}) => editor.chain().focus().deleteRange(range).setCodeBlock().run()},
    {title: 'Divider', desc: 'Visually divide blocks.', icon: 'fa-solid fa-minus', category: 'advanced', k: ['divider', 'hr', 'ayraç', 'horizontal', 'rule'], a: ['---'], cmd: ({editor, range}) => editor.chain().focus().deleteRange(range).setHorizontalRule().run()},
    {title: 'Callout', desc: 'Make writing stand out.', icon: 'fa-solid fa-lightbulb', category: 'advanced', k: ['callout', 'çağrı', 'bilgi', 'uyarı', 'info', 'box'], cmd: ({editor, range}) => editor.chain().focus().deleteRange(range).insertCallout().run()},
    {title: 'Mention', desc: 'Mention a person (@).', icon: 'fa-solid fa-at', category: 'media', k: ['mention', 'kişi', 'tag', 'bahset', 'person'], cmd: ({editor, range}) => editor.chain().focus().deleteRange(range).insertContent('@').run()},
    {title: 'Image', desc: 'Embed an image from URL.', icon: 'fa-regular fa-image', category: 'media', k: ['image', 'görsel', 'resim', 'img', 'picture', 'photo'], cmd: ({editor, range}) => {
        const url = window.prompt('Görsel URL giriniz:');
        if (!url) {
            editor.chain().focus().deleteRange(range).setParagraph().run();
            return;
        }
        editor.chain().focus().deleteRange(range).setImage({src: url}).run();
    }},
    {title: 'Emoji', desc: 'Insert an emoji.', icon: 'fa-regular fa-face-smile', category: 'media', k: ['emoji', 'smiley', 'ifade', 'face'], cmd: ({editor, range}) => editor.chain().focus().deleteRange(range).insertContent('😀').run()},
];

export const SlashCommand = Extension.create({
    name: 'slashCommand',

    addOptions() {
        return {
            suggestion: {
                char: '/',
                startOfLine: false,
                allowedPrefixes: [' ', ''],
                decorationClass: 'slash-suggestion',
                command: ({editor, range, props}) => {
                    (props.cmd || props.command)({editor, range});
                },
                items: ({query}) => {
                    const q = query.toLowerCase().trim();
                    if (!q) return COMMANDS;
                    return COMMANDS.filter((c) => {
                        const t = c.title.toLowerCase().includes(q);
                        const d = (c.desc || '').toLowerCase().includes(q);
                        const ks = (c.k || []).some((k) => k.toLowerCase().includes(q));
                        const as = (c.a || []).some((a) => a.toLowerCase().includes(q));
                        return t || d || ks || as;
                    });
                },
                render: () => {
                    let component;
                    let unmount;
                    let lastRange = null;
                    let lastEditor = null;

                    const pick = (props) => ({
                        items: props.items,
                        command: props.command,
                        editor: props.editor,
                        range: props.range,
                        query: props.query,
                    });

                    const cleanupQuery = () => {
                        if (!lastEditor || !lastRange) return;
                        try {
                            const {doc} = lastEditor.state;
                            const from = lastRange.from;
                            const to = lastRange.to;
                            if (from < 0 || to > doc.content.size || from >= to) return;
                            const text = doc.textBetween(from, to, '\n', '\n');
                            if (text.startsWith('/')) {
                                lastEditor.commands.deleteRange({from, to});
                            }
                        } catch (e) {
                            /* ignore */
                        }
                    };

                    return {
                        onStart: (props) => {
                            lastRange = props.range;
                            lastEditor = props.editor;
                            component = new VueRenderer(SlashMenu, {
                                props: pick(props),
                                editor: props.editor,
                            });
                            unmount = props.mount(component.element);
                        },
                        onUpdate: (props) => {
                            lastRange = props.range;
                            lastEditor = props.editor;
                            component?.updateProps(pick(props));
                        },
                        onExit: () => {
                            cleanupQuery();
                            unmount?.();
                            unmount = undefined;
                            component?.destroy();
                            component = undefined;
                            lastRange = null;
                            lastEditor = null;
                        },
                        onKeyDown: (props) => {
                            if (props.event.key === 'Escape') return true;
                            if (!component?.ref) return false;
                            return component.ref.onKeyDown(props.event);
                        },
                    };
                },
            },
        };
    },

    addProseMirrorPlugins() {
        return [
            Suggestion({
                editor: this.editor,
                ...this.options.suggestion,
            }),
        ];
    },
});