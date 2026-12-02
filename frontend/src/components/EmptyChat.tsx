import { Menu, MessageCircleMore } from 'lucide-react'

export default function EmptyChat({ onOpenSidebar }: { onOpenSidebar: () => void }) {
  return <div className="empty-chat">
    <button className="mobile-menu" onClick={onOpenSidebar}><Menu size={22} /></button>
    <div className="empty-symbol"><MessageCircleMore size={42} /><i /><i /></div>
    <p className="eyebrow">PRIVATE BY DESIGN</p><h1>Your conversations,<br /><span>all in one place.</span></h1>
    <p>Select a person or group to start chatting. Your message history stays available across devices.</p>
  </div>
}