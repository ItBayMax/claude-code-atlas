import { useQuery } from '@tanstack/react-query'
import { fetchFileContent } from '../api/client'
import { useSrcConfig } from './useSrcConfig'
import { stripSrcPrefix } from '../utils/fileUtils'

export function useFileContent(filePath: string, enabled = true) {
  const { config, isSrcConfigured } = useSrcConfig()

  // Strip src/ prefix so the API resolves the correct path.
  // modules.ts keyFiles have paths like "src/main.tsx", but when user
  // configures srcRoot to point to the src directory, the API already
  // looks inside srcRoot. So we strip "src/" from the beginning.
  const apiPath = stripSrcPrefix(filePath, config.srcRoot)

  return useQuery({
    queryKey: ['fileContent', apiPath],
    queryFn: () => fetchFileContent(apiPath),
    enabled: isSrcConfigured && enabled && !!apiPath,
  })
}
