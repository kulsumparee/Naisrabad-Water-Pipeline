import { useContext } from 'react'
import { PreviewContext } from './previewContextValue'

export function usePreview() {
  const context = useContext(PreviewContext)
  if (!context) {
    throw new Error('usePreview must be used within PreviewProvider')
  }
  return context
}
