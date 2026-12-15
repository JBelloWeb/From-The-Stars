
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "categorias": {
                  Row: {
                    "afines": (string)[],"clave": string,"color": string | null,"created_at": string,"deleted_at": string | null,"descripcion": string | null,"es_sistema": boolean,"grupo": string,"id": string,"nombre": string,"oculta": boolean,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "afines"?: (string)[],"clave": string,"color"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"descripcion"?: string | null,"es_sistema"?: boolean,"grupo": string,"id"?: string,"nombre": string,"oculta"?: boolean,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "afines"?: (string)[],"clave"?: string,"color"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"descripcion"?: string | null,"es_sistema"?: boolean,"grupo"?: string,"id"?: string,"nombre"?: string,"oculta"?: boolean,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"cita_categorias": {
                  Row: {
                    "categoria_id": string,"cita_id": string,"created_at": string,"deleted_at": string | null,"origen": string,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "categoria_id": string,"cita_id": string,"created_at"?: string,"deleted_at"?: string | null,"origen"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "categoria_id"?: string,"cita_id"?: string,"created_at"?: string,"deleted_at"?: string | null,"origen"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "cita_categorias_categoria_id_fkey"
      columns: ["categoria_id"]
isOneToOne: false
      referencedRelation: "categorias"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cita_categorias_cita_id_fkey"
      columns: ["cita_id"]
isOneToOne: false
      referencedRelation: "citas"
      referencedColumns: ["id"]
    }
                  ]
                },"citas": {
                  Row: {
                    "busqueda": unknown,"created_at": string,"deleted_at": string | null,"excluir_de_cartas": boolean,"favorita": boolean,"id": string,"idioma": string,"libro_id": string,"nota_personal": string | null,"origen": string,"pagina": string | null,"pendiente_etiquetado": boolean,"personaje_id": string | null,"texto": string,"texto_hash": string,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "busqueda"?: never,"created_at"?: string,"deleted_at"?: string | null,"excluir_de_cartas"?: boolean,"favorita"?: boolean,"id"?: string,"idioma"?: string,"libro_id": string,"nota_personal"?: string | null,"origen"?: string,"pagina"?: string | null,"pendiente_etiquetado"?: boolean,"personaje_id"?: string | null,"texto": string,"texto_hash"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "busqueda"?: never,"created_at"?: string,"deleted_at"?: string | null,"excluir_de_cartas"?: boolean,"favorita"?: boolean,"id"?: string,"idioma"?: string,"libro_id"?: string,"nota_personal"?: string | null,"origen"?: string,"pagina"?: string | null,"pendiente_etiquetado"?: boolean,"personaje_id"?: string | null,"texto"?: string,"texto_hash"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "citas_libro_id_fkey"
      columns: ["libro_id"]
isOneToOne: false
      referencedRelation: "libros"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "citas_personaje_id_fkey"
      columns: ["personaje_id"]
isOneToOne: false
      referencedRelation: "personajes"
      referencedColumns: ["id"]
    }
                  ]
                },"credencial_pin": {
                  Row: {
                    "actualizado_at": string,"hash": string,"id": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_at"?: string,"hash": string,"id"?: boolean
                  }
                  Update: {
                    "actualizado_at"?: string,"hash"?: string,"id"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"lecturas": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"estado": string,"fecha_fin": string | null,"fecha_inicio": string | null,"id": string,"libro_id": string,"numero": number,"precision_fecha": string,"reflexion": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"estado"?: string,"fecha_fin"?: string | null,"fecha_inicio"?: string | null,"id"?: string,"libro_id": string,"numero"?: number,"precision_fecha"?: string,"reflexion"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"estado"?: string,"fecha_fin"?: string | null,"fecha_inicio"?: string | null,"id"?: string,"libro_id"?: string,"numero"?: number,"precision_fecha"?: string,"reflexion"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lecturas_libro_id_fkey"
      columns: ["libro_id"]
isOneToOne: false
      referencedRelation: "libros"
      referencedColumns: ["id"]
    }
                  ]
                },"libros": {
                  Row: {
                    "anio": number | null,"autor": string | null,"created_at": string,"deleted_at": string | null,"estado": string,"formato": string | null,"id": string,"idioma": string,"orden_en_saga": number | null,"origen": string,"portada_url": string | null,"puntuacion": number | null,"reflexion_general": string | null,"saga_id": string | null,"titulo": string,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "anio"?: number | null,"autor"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"estado"?: string,"formato"?: string | null,"id"?: string,"idioma"?: string,"orden_en_saga"?: number | null,"origen"?: string,"portada_url"?: string | null,"puntuacion"?: number | null,"reflexion_general"?: string | null,"saga_id"?: string | null,"titulo": string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "anio"?: number | null,"autor"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"estado"?: string,"formato"?: string | null,"id"?: string,"idioma"?: string,"orden_en_saga"?: number | null,"origen"?: string,"portada_url"?: string | null,"puntuacion"?: number | null,"reflexion_general"?: string | null,"saga_id"?: string | null,"titulo"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "libros_saga_id_fkey"
      columns: ["saga_id"]
isOneToOne: false
      referencedRelation: "sagas"
      referencedColumns: ["id"]
    }
                  ]
                },"login_intentos": {
                  Row: {
                    "bloqueado_hasta": string | null,"created_at": string,"fallos": number,"id": boolean,"nivel_bloqueo": number,"ultimo_fallo_at": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bloqueado_hasta"?: string | null,"created_at"?: string,"fallos"?: number,"id"?: boolean,"nivel_bloqueo"?: number,"ultimo_fallo_at"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "bloqueado_hasta"?: string | null,"created_at"?: string,"fallos"?: number,"id"?: boolean,"nivel_bloqueo"?: number,"ultimo_fallo_at"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"personajes": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"id": string,"libro_id": string | null,"nombre": string,"origen": string,"saga_id": string | null,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"libro_id"?: string | null,"nombre": string,"origen"?: string,"saga_id"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"libro_id"?: string | null,"nombre"?: string,"origen"?: string,"saga_id"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "personajes_libro_id_fkey"
      columns: ["libro_id"]
isOneToOne: false
      referencedRelation: "libros"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "personajes_saga_id_fkey"
      columns: ["saga_id"]
isOneToOne: false
      referencedRelation: "sagas"
      referencedColumns: ["id"]
    }
                  ]
                },"respuestas_recientes": {
                  Row: {
                    "cita_id": string,"created_at": string,"id": string,"origen": string,"respondida_at": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cita_id": string,"created_at"?: string,"id"?: string,"origen": string,"respondida_at"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "cita_id"?: string,"created_at"?: string,"id"?: string,"origen"?: string,"respondida_at"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "respuestas_recientes_cita_id_fkey"
      columns: ["cita_id"]
isOneToOne: false
      referencedRelation: "citas"
      referencedColumns: ["id"]
    }
                  ]
                },"sagas": {
                  Row: {
                    "autor": string | null,"created_at": string,"deleted_at": string | null,"id": string,"nombre": string,"origen": string,"puntuacion": number | null,"reflexion": string | null,"total_libros": number | null,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "autor"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"nombre": string,"origen"?: string,"puntuacion"?: number | null,"reflexion"?: string | null,"total_libros"?: number | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "autor"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"nombre"?: string,"origen"?: string,"puntuacion"?: number | null,"reflexion"?: string | null,"total_libros"?: number | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"uso_ia": {
                  Row: {
                    "costo_usd": number,"created_at": string,"mes": string,"tokens_entrada": number,"tokens_salida": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "costo_usd"?: number,"created_at"?: string,"mes": string,"tokens_entrada"?: number,"tokens_salida"?: number,"updated_at"?: string
                  }
                  Update: {
                    "costo_usd"?: number,"created_at"?: string,"mes"?: string,"tokens_entrada"?: number,"tokens_salida"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "aplicar_categorias_ia":
{ Args: { "p_asignaciones": Json }; Returns: number
                           },
"borrar_saga":
{ Args: { "p_saga": string }; Returns: undefined
                           },
"buscar_citas":
{ Args: { "p_categorias"?: (string)[],"p_libro"?: string,"p_limite"?: number,"p_offset"?: number,"p_origen"?: string,"p_pendientes"?: boolean,"p_personaje"?: string,"p_q"?: string,"p_saga"?: string,"p_solo_favoritas"?: boolean }; Returns: {
              "categorias": Json,"created_at": string,"excluir_de_cartas": boolean,"favorita": boolean,"id": string,"idioma": string,"libro_autor": string,"libro_id": string,"libro_titulo": string,"nota_personal": string,"origen": string,"pagina": string,"pendiente_etiquetado": boolean,"personaje_id": string,"personaje_nombre": string,"saga_id": string,"saga_nombre": string,"texto": string,"total": number
            }[]
                           },
"carta_contexto":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"estado_libro_derivado":
{ Args: { "p_libro_id": string }; Returns: string
                           },
"gasto_ia_mes":
{ Args: { "p_mes": string }; Returns: number
                           },
"listar_bitacora":
{ Args: Record<PropertyKey, never>; Returns: {
              "autor": string,"citas": number,"created_at": string,"estado": string,"formato": string,"id": string,"inicio_en_curso": string,"orden_en_saga": number,"portada_url": string,"primera_lectura": string,"puntuacion": number,"saga_id": string,"saga_nombre": string,"titulo": string,"ultima_lectura": string,"updated_at": string,"veces_leido": number
            }[]
                           },
"login_bloqueado_hasta":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"login_registrar_exito":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"login_registrar_fallo":
{ Args: Record<PropertyKey, never>; Returns: Record<string, unknown>
                           },
"normalizar_busqueda":
{ Args: { "p_texto": string }; Returns: string
                           },
"normalizar_texto":
{ Args: { "p_texto": string }; Returns: string
                           },
"reordenar_saga":
{ Args: { "p_libros": (string)[],"p_ordenes": (number)[],"p_saga": string }; Returns: undefined
                           },
"sumar_uso_ia":
{ Args: { "p_costo_usd": number,"p_mes": string,"p_tokens_entrada": number,"p_tokens_salida": number }; Returns: number
                           },
"tsquery_busqueda":
{ Args: { "p_q": string }; Returns: unknown
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
