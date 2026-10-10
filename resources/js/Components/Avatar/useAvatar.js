export function useAvatar() {
    const colors = [
        "#E57373", "#F06292", "#BA68C8", "#64B5F6", "#4DB6AC",
        "#81C784", "#FFD54F", "#FFB74D", "#A1887F", "#90A4AE",
        "#D32F2F", "#C2185B", "#7B1FA2", "#1976D2", "#00796B",
        "#388E3C", "#FFA000", "#F57C00", "#5D4037", "#455A64",
        "#9C27B0", "#3F51B5", "#009688", "#8BC34A", "#CDDC39"
    ];

    function getInitials(name) {
        const words = name.trim().split(/\s+/);
        if (words.length === 1) {
            return words[0][0].toUpperCase();
        }
        return (words[0][0] + words[words.length - 1][0]).toUpperCase();
    }

    function getColorByInitial(char) {
        const index = char.toUpperCase().charCodeAt(0) % colors.length;
        return colors[index];
    }

    function createAvatar(name, size = 150, style = null) {
        name = name || 'M X';
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');

        const initials = getInitials(name);
        const bgColor = getColorByInitial(initials[0]);

        if (style === null || style === undefined) {
            ctx.fillStyle = bgColor;
        } else {
            const gradient = ctx.createLinearGradient(0, 0, size, size);
            gradient.addColorStop(0, bgColor);
            gradient.addColorStop(1, getColorByInitial(initials[1] || initials[0]));
            ctx.fillStyle = gradient;
        }
        ctx.fillRect(0, 0, size, size);

        ctx.fillStyle = '#fff';
        ctx.font = `${size / 2.3}px 'Open Sans', sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(initials, size / 2, size / 1.85);

        return canvas.toDataURL();
    }

    return { getInitials, getColorByInitial, createAvatar };
}