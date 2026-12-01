import { PlaceholderPage } from '../../components/common/PlaceholderPage'
import { Button } from '../../components/ui/Button'

export function AnnouncementsPage() {
  return (
    <PlaceholderPage
      title="Announcements"
      description="Publish committee announcements and water interruption notices for members."
      moduleName="announcements"
      actions={<Button disabled>New announcement</Button>}
      plannedWork={[
        'Publish committee announcements in English.',
        'Notify members about water interruptions.',
        'Control visibility dates and audience.',
      ]}
      sampleColumns={[
        { key: 'title', label: 'Title' },
        { key: 'type', label: 'Type' },
        { key: 'published', label: 'Published' },
        { key: 'status', label: 'Status' },
      ]}
    />
  )
}
