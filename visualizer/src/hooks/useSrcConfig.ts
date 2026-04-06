import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { fetchConfig, saveConfig } from '../api/client'

const STORAGE_KEY = 'visualizer-config'

export function useSrcConfig() {
  const queryClient = useQueryClient()

  const query = useQuery({
    queryKey: ['config'],
    queryFn: async () => {
      // Try localStorage first for instant load
      const cached = localStorage.getItem(STORAGE_KEY)
      if (cached) {
        try {
          return JSON.parse(cached) as { srcRoot: string | null; docRoot: string | null }
        } catch { /* ignore */ }
      }
      const config = await fetchConfig()
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config))
      return config
    },
  })

  const mutation = useMutation({
    mutationFn: async (newConfig: { srcRoot?: string; docRoot?: string }) => {
      const result = await saveConfig(newConfig)
      if (!result.valid) {
        throw new Error(result.error || 'Invalid path')
      }
      return result
    },
    onSuccess: (data) => {
      const config = {
        srcRoot: data.srcRoot ?? null,
        docRoot: data.docRoot ?? null,
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config))
      queryClient.setQueryData(['config'], config)
      // Invalidate dependent queries
      queryClient.invalidateQueries({ queryKey: ['directory'] })
      queryClient.invalidateQueries({ queryKey: ['fileContent'] })
      queryClient.invalidateQueries({ queryKey: ['docDirectory'] })
      queryClient.invalidateQueries({ queryKey: ['docFileContent'] })
    },
  })

  const setSrcRoot = async (srcRoot: string) => {
    await mutation.mutateAsync({ srcRoot })
  }

  const setDocRoot = async (docRoot: string) => {
    await mutation.mutateAsync({ docRoot })
  }

  return {
    config: query.data ?? { srcRoot: null, docRoot: null },
    isLoading: query.isLoading,
    isSrcConfigured: !!query.data?.srcRoot,
    isDocConfigured: !!query.data?.docRoot,
    setSrcRoot,
    setDocRoot,
    isSaving: mutation.isPending,
    error: mutation.error?.message ?? query.error?.message,
  }
}
