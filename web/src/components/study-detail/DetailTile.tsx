import { Children, cloneElement, isValidElement, useId, useState, Fragment, type ReactElement, type ReactNode } from 'react'
import StudyIcon from './StudyIcon'

export type DetailIconName = 'flask' | 'clock' | 'wallet' | 'pin' | 'leaf'
export function DetailIcon({ name }: { name: DetailIconName }) {
  return <StudyIcon name={name === 'flask' ? 'study' : name} />
}
interface DetailTileProps {
  title: string; expanded?: boolean; icon: DetailIconName; tone: 'yellow' | 'purple' | 'coral' | 'green'; children: ReactNode
  onToggle?: () => void
}
const colors = { yellow: 'ochre', purple: 'lavender', coral: 'coral', green: 'sage' }
export default function DetailTile({ title, icon, tone, children, expanded = false, onToggle }: DetailTileProps) {
  const id = useId()
  return <details open={expanded} className={`tile ${colors[tone]} detail-tile detail-tile--${tone}`}>
    <summary aria-expanded={expanded} aria-controls={id} onClick={onToggle ? (event) => { event.preventDefault(); onToggle() } : undefined}>
      <span className="tile-icon"><DetailIcon name={icon} /></span>
      <h2>{title.replace(/ (\S+) \?$/, ' $1\u00a0?').split('<wbr>').map((part, i) => <Fragment key={i}>{i > 0 && <wbr />}{part}</Fragment>)}</h2><span className="tile-plus"><StudyIcon name="plus" /></span>
    </summary>
    <div className="tile-content" id={id} role="region" aria-label={title.replace('<wbr>', '')}>{children}</div>
  </details>
}
export function DetailTileGroup({ children, initialSection }: { children: ReactNode; initialSection: string | null }) {
  const tiles = Children.toArray(children).filter((child): child is ReactElement<DetailTileProps> => isValidElement<DetailTileProps>(child) && child.type === DetailTile)
  const [selected, setSelected] = useState(initialSection)
  return <div className="bento study-detail__tiles">{tiles.map(tile => cloneElement(tile, {
    key: tile.props.tone, expanded: selected === tile.props.tone,
    onToggle: () => setSelected(selected === tile.props.tone ? null : tile.props.tone),
  }))}</div>
}
