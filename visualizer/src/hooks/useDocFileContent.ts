import { useQuery } from '@tanstack/react-query'
import { fetchDocFileContent } from '../api/client'
import { useSrcConfig } from './useSrcConfig'

export function useDocFileContent(filePath: string, enabled = true) {
  const { isDocConfigured } = useSrcConfig()

  return useQuery({
    queryKey: ['docFileContent', filePath],
    queryFn: () => fetchDocFileContent(filePath),
    enabled: isDocConfigured && enabled && !!filePath,
  })
}
