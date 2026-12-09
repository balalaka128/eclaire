import './study-detail/reference.css'
import StudyIcon from './study-detail/StudyIcon'
import ui from './study-detail/approved-copy.json'
export interface StepProgressProps {
  currentStep: number
  onStepClick?: (stepId: number) => void
  lang?: 'fr' | 'en'
  completedSteps?: number[]
  className?: string
}
export default function StepProgress({ currentStep, onStepClick, lang = 'fr', completedSteps, className = '' }: StepProgressProps) {
  const labels = lang === 'fr' ? ui.routeLabels : ['Answer', 'Results', 'Understand', 'Prepare']
  return <nav aria-label="Votre parcours" className={`route ${className}`}>
    {labels.map((label, i) => {
      const id = i + 1
      const done = completedSteps ? completedSteps.includes(id) : id < currentStep
      return <button type="button" key={id} className={id === currentStep ? 'active' : done ? 'done' : ''}
        aria-current={id === currentStep ? 'step' : undefined} disabled={!onStepClick} onClick={() => onStepClick?.(id)}>
        <span className="route-dot">{done ? <StudyIcon name="check" /> : <span />}</span><span>{label}</span>
      </button>
    })}
  </nav>
}
