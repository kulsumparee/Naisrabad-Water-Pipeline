import { PlaceholderPage } from '../../components/common/PlaceholderPage'

export function MemberAnnouncementsPage() {
  return (
    <PlaceholderPage
      title="Announcements"
      description="Committee announcements and water interruption notices published for members."
      moduleName="member announcements"
      plannedWork={[
        'List current committee announcements.',
        'Highlight water interruption notices.',
        'Show only published, in-date notices.',
      ]}
      sampleColumns={[
        { key: 'title', label: 'Title' },
        { key: 'type', label: 'Type' },
        { key: 'published', label: 'Published' },
      ]}
    />
  )
}
