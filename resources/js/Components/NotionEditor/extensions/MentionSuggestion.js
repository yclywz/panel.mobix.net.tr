import {VueRenderer} from '@tiptap/vue-3';
import MentionMenu from '@/Components/NotionEditor/menus/MentionMenu.vue';

export const MENTION_USERS = [
    {id: '1', label: 'Ahmet Yılmaz'},
    {id: '2', label: 'Ayşe Kaya'},
    {id: '3', label: 'Mehmet Demir'},
    {id: '4', label: 'Fatma Şahin'},
    {id: '5', label: 'Ali Çelik'},
    {id: '6', label: 'Zeynep Arslan'},
    {id: '7', label: 'Mustafa Öztürk'},
    {id: '8', label: 'Elif Doğan'},
];

export const MentionSuggestionConfig = () => {
    let component;
    let unmount;

    const pick = (props) => ({
        items: props.items,
        command: props.command,
    });

    return {
        char: '@',
        allowedPrefixes: [' ', ''],
        decorationClass: 'mention-suggestion',
        items: ({query}) => {
            const q = query.toLowerCase().trim();
            if (!q) return MENTION_USERS;
            return MENTION_USERS.filter((u) => (u.label || u.id).toLowerCase().includes(q));
        },
        command: ({editor, range, props}) => {
            editor
                .chain()
                .focus()
                .deleteRange(range.from, range.to)
                .insertContentAt(range.from, [
                    {type: 'mention', attrs: {id: props.id, label: props.label}},
                    {type: 'text', text: ' '},
                ])
                .run();
        },
        render: () => ({
            onStart: (props) => {
                component = new VueRenderer(MentionMenu, {
                    props: pick(props),
                    editor: props.editor,
                });
                unmount = props.mount(component.element);
            },
            onUpdate: (props) => {
                component?.updateProps(pick(props));
            },
            onExit: () => {
                unmount?.();
                unmount = undefined;
                component?.destroy();
                component = undefined;
            },
            onKeyDown: (props) => {
                if (props.event.key === 'Escape') return true;
                if (!component?.ref) return false;
                return component.ref.onKeyDown(props.event);
            },
        }),
    };
};