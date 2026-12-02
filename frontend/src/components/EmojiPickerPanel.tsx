
import EmojiPicker, {
  Theme,
  EmojiStyle
} from 'emoji-picker-react'

interface Props {
  onSelect: (emoji: string) => void
}

export default function EmojiPickerPanel({
  onSelect
}: Props) {
  return (
    <EmojiPicker
      theme={Theme.DARK}
      emojiStyle={EmojiStyle.NATIVE}
      onEmojiClick={data => onSelect(data.emoji)}
      width="100%"
      height="100%"
      previewConfig={{
        showPreview: false
      }}
    />
  )
}
