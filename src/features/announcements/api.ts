import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type PageRequest, type PageResult, searchableTerm } from '@/lib/pagination'
import { supabase } from '@/lib/supabase'

const BUCKET = 'catalog-media'

export type PropertyType =
  | 'lot'
  | 'sitio'
  | 'house'
  | 'apartment'
  | 'chacara'
  | 'farm'
  | 'commercial'
  | 'launch'
export type TransactionType = 'sale' | 'rent'
export type AnnouncementStatus = 'draft' | 'published' | 'reserved' | 'sold' | 'inactive'

/** Dados usados na calculadora de ágio (anúncios do tipo Cessão) — persistidos
 * pra poder reabrir a calculadora já preenchida numa edição futura. */
export type AgioCalculation = {
  valorOriginal: number | null
  valorPago: number | null
  saldoDevedor: number | null
  valorMercado: number | null
  custosTransferencia: number | null
  taxaTransferencia: string
  margem: string
  valorPrestacao: number | null
  diaVencimento: number | null
  /** Data (ISO yyyy-mm-dd) até a qual "valorPago"/"saldoDevedor" estão em dia —
   * avança sozinha quando a calculadora detecta vencimentos passados. */
  dataReferencia: string | null
}

export type Announcement = {
  id: string
  tenant_id: string
  title: string
  subtitle: string | null
  slug: string
  reference_code: string | null
  description: string | null
  property_type: PropertyType
  transaction_type: TransactionType
  is_assignment: boolean
  status: AnnouncementStatus
  price: number
  promotional_price: number | null
  featured: boolean
  promotion: boolean
  video_url: string | null
  zip_code: string | null
  street: string | null
  address_number: string | null
  complement: string | null
  neighborhood: string | null
  city: string | null
  state: string | null
  bedrooms: number | null
  suites: number | null
  bathrooms: number | null
  parking_spaces: number | null
  land_area: number | null
  built_area: number | null
  private_area: number | null
  condominium_fee: number | null
  iptu: number | null
  development_id: string | null
  partner_id: string | null
  owner_id: string | null
  broker_id: string | null
  responsible_profile_id: string | null
  agio_calculation: AgioCalculation | null
  published_at: string | null
  created_at: string
  updated_at: string
}

export type AnnouncementImage = {
  id: string
  announcement_id: string
  path: string
  caption: string | null
  sort_order: number
  is_cover: boolean
}

const ANNOUNCEMENT_COLUMNS =
  'id, tenant_id, title, subtitle, slug, reference_code, description, property_type, transaction_type, is_assignment, status, price, promotional_price, featured, promotion, video_url, zip_code, street, address_number, complement, neighborhood, city, state, bedrooms, suites, bathrooms, parking_spaces, land_area, built_area, private_area, condominium_fee, iptu, development_id, partner_id, owner_id, broker_id, responsible_profile_id, agio_calculation, published_at, created_at, updated_at'

export function announcementImageUrl(path: string): string {
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
  return data.publicUrl
}

export function useAnnouncements(tenantId: string | null | undefined) {
  return useQuery({
    queryKey: ['announcements', tenantId],
    enabled: !!tenantId,
    queryFn: async (): Promise<Announcement[]> => {
      const { data, error } = await supabase
        .from('announcements')
        .select(ANNOUNCEMENT_COLUMNS)
        .eq('tenant_id', tenantId!)
        .order('created_at', { ascending: false })

      if (error) throw error
      return data
    },
  })
}

export type AnnouncementSort = 'created_at' | 'title' | 'price' | 'status'

/** Listagem interna escalável: traz somente a página pedida e a contagem
 * total, mantendo a RLS como fonte de verdade do escopo do usuário. */
export function useAnnouncementsPage(
  tenantId: string | null | undefined,
  request: PageRequest<AnnouncementSort> & { status?: AnnouncementStatus },
) {
  return useQuery({
    queryKey: ['announcements-page', tenantId, request],
    enabled: !!tenantId,
    queryFn: async (): Promise<PageResult<Announcement>> => {
      let query = supabase
        .from('announcements')
        .select(ANNOUNCEMENT_COLUMNS, { count: 'exact' })
        .eq('tenant_id', tenantId!)

      if (request.status) query = query.eq('status', request.status)
      const term = searchableTerm(request.search)
      if (term) {
        query = query.or(`title.ilike.%${term}%,reference_code.ilike.%${term}%,city.ilike.%${term}%`)
      }

      const from = request.page * request.pageSize
      const { data, count, error } = await query
        .order(request.sortBy, { ascending: request.ascending })
        .range(from, from + request.pageSize - 1)
      if (error) throw error
      return { data: data ?? [], total: count ?? 0 }
    },
  })
}

/** Portal público — só enxerga anúncios `published` (garantido por RLS,
 * não só por este filtro no client). */
export function usePublicAnnouncements(tenantId: string | null | undefined) {
  return useQuery({
    queryKey: ['public-announcements', tenantId],
    enabled: !!tenantId,
    queryFn: async (): Promise<Announcement[]> => {
      const { data, error } = await supabase
        .from('announcements')
        .select(ANNOUNCEMENT_COLUMNS)
        .eq('tenant_id', tenantId!)
        .eq('status', 'published')
        .order('featured', { ascending: false })
        .order('promotion', { ascending: false })
        .order('published_at', { ascending: false })

      if (error) throw error
      return data
    },
  })
}

/** Mapa announcement_id -> path da foto de capa, pra montar os cards da
 * home pública sem precisar de N queries (uma por anúncio). */
export function usePublicAnnouncementCovers(announcementIds: string[]) {
  return useQuery({
    queryKey: ['public-announcement-covers', announcementIds],
    enabled: announcementIds.length > 0,
    queryFn: async (): Promise<Record<string, string>> => {
      const { data, error } = await supabase
        .from('announcement_images')
        .select('announcement_id, path')
        .in('announcement_id', announcementIds)
        .eq('is_cover', true)

      if (error) throw error
      return Object.fromEntries(data.map((row) => [row.announcement_id, row.path]))
    },
  })
}

/** Mapa announcement_id -> todas as fotos (ordenadas), pra montar o "deck"
 * da home animada sem N queries. Ao contrário de usePublicAnnouncementCovers
 * (só a capa), traz a galeria inteira — mesma tabela/RLS já pública (usada
 * hoje na galeria com lightbox da página de detalhe). */
export function usePublicAnnouncementGalleries(announcementIds: string[]) {
  return useQuery({
    queryKey: ['public-announcement-galleries', announcementIds],
    enabled: announcementIds.length > 0,
    queryFn: async (): Promise<Record<string, AnnouncementImage[]>> => {
      const { data, error } = await supabase
        .from('announcement_images')
        .select('id, announcement_id, path, caption, sort_order, is_cover')
        .in('announcement_id', announcementIds)
        .order('sort_order')

      if (error) throw error

      const byAnnouncement: Record<string, AnnouncementImage[]> = {}
      for (const image of data) {
        ;(byAnnouncement[image.announcement_id] ??= []).push(image)
      }
      return byAnnouncement
    },
  })
}

export function usePublicAnnouncement(tenantId: string | null | undefined, slug: string | null | undefined) {
  return useQuery({
    queryKey: ['public-announcement', tenantId, slug],
    enabled: !!tenantId && !!slug,
    queryFn: async (): Promise<Announcement | null> => {
      const { data, error } = await supabase
        .from('announcements')
        .select(ANNOUNCEMENT_COLUMNS)
        .eq('tenant_id', tenantId!)
        .eq('slug', slug!)
        .eq('status', 'published')
        .maybeSingle()

      if (error) throw error
      return data
    },
  })
}

export function useAnnouncement(id: string | null | undefined) {
  return useQuery({
    queryKey: ['announcement', id],
    enabled: !!id,
    queryFn: async (): Promise<Announcement> => {
      const { data, error } = await supabase
        .from('announcements')
        .select(ANNOUNCEMENT_COLUMNS)
        .eq('id', id!)
        .single()

      if (error) throw error
      return data
    },
  })
}

export function useAnnouncementImages(announcementId: string | null | undefined) {
  return useQuery({
    queryKey: ['announcement-images', announcementId],
    enabled: !!announcementId,
    queryFn: async (): Promise<AnnouncementImage[]> => {
      const { data, error } = await supabase
        .from('announcement_images')
        .select('id, announcement_id, path, caption, sort_order, is_cover')
        .eq('announcement_id', announcementId!)
        .order('sort_order')

      if (error) throw error
      return data
    },
  })
}

export function useAnnouncementAmenities(announcementId: string | null | undefined) {
  return useQuery({
    queryKey: ['announcement-amenities', announcementId],
    enabled: !!announcementId,
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await supabase
        .from('announcement_amenities')
        .select('amenity_key')
        .eq('announcement_id', announcementId!)

      if (error) throw error
      return data.map((row) => row.amenity_key)
    },
  })
}

export function useAmenitiesCatalog() {
  return useQuery({
    queryKey: ['amenities'],
    queryFn: async (): Promise<{ key: string; label: string }[]> => {
      const { data, error } = await supabase.from('amenities').select('key, label').order('label')
      if (error) throw error
      return data
    },
  })
}

export type AnnouncementInput = {
  title: string
  subtitle: string
  reference_code: string
  description: string
  property_type: PropertyType
  transaction_type: TransactionType
  is_assignment: boolean
  price: number
  promotional_price: number | null
  featured: boolean
  promotion: boolean
  video_url: string
  zip_code: string
  street: string
  address_number: string
  complement: string
  neighborhood: string
  city: string
  state: string
  bedrooms: number | null
  suites: number | null
  bathrooms: number | null
  parking_spaces: number | null
  land_area: number | null
  built_area: number | null
  private_area: number | null
  condominium_fee: number | null
  iptu: number | null
  development_id: string | null
  partner_id: string | null
  owner_id: string | null
  broker_id: string | null
  responsible_profile_id: string | null
  agio_calculation: AgioCalculation | null
}

function toRow(input: AnnouncementInput) {
  return {
    title: input.title,
    subtitle: input.subtitle || null,
    reference_code: input.reference_code || null,
    description: input.description || null,
    property_type: input.property_type,
    transaction_type: input.transaction_type,
    is_assignment: input.is_assignment,
    price: input.price,
    promotional_price: input.promotional_price,
    featured: input.featured,
    promotion: input.promotion,
    video_url: input.video_url || null,
    zip_code: input.zip_code || null,
    street: input.street || null,
    address_number: input.address_number || null,
    complement: input.complement || null,
    neighborhood: input.neighborhood || null,
    city: input.city || null,
    state: input.state || null,
    bedrooms: input.bedrooms,
    suites: input.suites,
    bathrooms: input.bathrooms,
    parking_spaces: input.parking_spaces,
    land_area: input.land_area,
    built_area: input.built_area,
    private_area: input.private_area,
    condominium_fee: input.condominium_fee,
    iptu: input.iptu,
    development_id: input.development_id,
    partner_id: input.partner_id,
    owner_id: input.owner_id,
    broker_id: input.broker_id,
    responsible_profile_id: input.responsible_profile_id,
    agio_calculation: input.agio_calculation,
  }
}

export function useCreateAnnouncement(tenantId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: AnnouncementInput & { slug: string }): Promise<Announcement> => {
      const { data: userData } = await supabase.auth.getUser()
      const { data, error } = await supabase
        .from('announcements')
        .insert({
          tenant_id: tenantId,
          slug: input.slug,
          status: 'draft',
          ...toRow(input),
          created_by: userData.user?.id ?? null,
        })
        .select(ANNOUNCEMENT_COLUMNS)
        .single()

      if (error) throw error
      return data
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['announcements', tenantId] }),
        queryClient.invalidateQueries({ queryKey: ['announcements-page', tenantId] }),
        queryClient.invalidateQueries({ queryKey: ['public-announcements', tenantId] }),
      ]),
  })
}

export function useUpdateAnnouncement(tenantId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      status,
      ...input
    }: { id: string; status?: AnnouncementStatus } & AnnouncementInput): Promise<Announcement> => {
      const { data: userData } = await supabase.auth.getUser()
      const { data, error } = await supabase
        .from('announcements')
        .update({
          ...toRow(input),
          ...(status ? { status } : {}),
          updated_by: userData.user?.id ?? null,
        })
        .eq('id', id)
        .select(ANNOUNCEMENT_COLUMNS)
        .single()

      if (error) throw error
      return data
    },
    onSuccess: (announcement) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['announcements', tenantId] }),
        queryClient.invalidateQueries({ queryKey: ['announcements-page', tenantId] }),
        queryClient.invalidateQueries({ queryKey: ['announcement', announcement.id] }),
        queryClient.invalidateQueries({ queryKey: ['public-announcements', tenantId] }),
        queryClient.invalidateQueries({ queryKey: ['public-announcement', tenantId] }),
      ]),
  })
}

export function useDeleteAnnouncement(tenantId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      const { data: images } = await supabase
        .from('announcement_images')
        .select('path')
        .eq('announcement_id', id)

      if (images && images.length > 0) {
        await supabase.storage.from(BUCKET).remove(images.map((img) => img.path))
      }

      const { error } = await supabase.from('announcements').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['announcements', tenantId] }),
        queryClient.invalidateQueries({ queryKey: ['announcements-page', tenantId] }),
        queryClient.invalidateQueries({ queryKey: ['public-announcements', tenantId] }),
        queryClient.invalidateQueries({ queryKey: ['public-announcement', tenantId] }),
      ]),
  })
}

export function useUploadAnnouncementImage(announcementId: string, tenantId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (file: File): Promise<AnnouncementImage> => {
      const ext = file.name.split('.').pop() || 'jpg'
      const path = `${tenantId}/announcements/${announcementId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`

      const { count, error: countError } = await supabase
        .from('announcement_images')
        .select('id', { count: 'exact', head: true })
        .eq('announcement_id', announcementId)
      if (countError) throw countError

      const { data, error } = await supabase
        .from('announcement_images')
        .insert({
          tenant_id: tenantId,
          announcement_id: announcementId,
          path,
          sort_order: count ?? 0,
          is_cover: (count ?? 0) === 0,
        })
        .select('id, announcement_id, path, caption, sort_order, is_cover')
        .single()

      if (error) throw error
      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(path, file, { contentType: file.type })
      if (uploadError) {
        const { error: cleanupError } = await supabase.from('announcement_images').delete().eq('id', data.id)
        if (cleanupError) throw new Error('Falha no envio e na remoção do registro da foto. Atualize a galeria e remova o registro incompleto.')
        throw uploadError
      }
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['announcement-images', announcementId] })
    },
  })
}

export function useAnnouncementPhotoLimit() {
  return useQuery({
    queryKey: ['announcement-photo-limit'],
    queryFn: async (): Promise<number> => {
      const { data, error } = await supabase.rpc('announcement_photo_limit')
      if (error) throw error
      return data as number
    },
    staleTime: 60_000,
  })
}

export function useRemoveAnnouncementImage(announcementId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (image: AnnouncementImage): Promise<void> => {
      await supabase.storage.from(BUCKET).remove([image.path])
      const { error } = await supabase.from('announcement_images').delete().eq('id', image.id)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['announcement-images', announcementId] })
    },
  })
}

export function useSetCoverImage(announcementId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (imageId: string): Promise<void> => {
      const { error: unsetError } = await supabase
        .from('announcement_images')
        .update({ is_cover: false })
        .eq('announcement_id', announcementId)
        .eq('is_cover', true)
      if (unsetError) throw unsetError

      const { error: setError } = await supabase
        .from('announcement_images')
        .update({ is_cover: true })
        .eq('id', imageId)
      if (setError) throw setError
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['announcement-images', announcementId] })
    },
  })
}

export function useSetAmenities(announcementId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (keys: string[]): Promise<void> => {
      const { error: deleteError } = await supabase
        .from('announcement_amenities')
        .delete()
        .eq('announcement_id', announcementId)
      if (deleteError) throw deleteError

      if (keys.length > 0) {
        const { error: insertError } = await supabase
          .from('announcement_amenities')
          .insert(keys.map((amenity_key) => ({ announcement_id: announcementId, amenity_key })))
        if (insertError) throw insertError
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['announcement-amenities', announcementId] })
    },
  })
}
