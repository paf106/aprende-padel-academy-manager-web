
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "classes": {
          Tables: {
            "course_enrollments": {
                  Row: {
                    "course_id": string,"organization_id": string,"student_id": string
                  }
                  Insert: {
                    "course_id": string,"organization_id": string,"student_id": string
                  }
                  Update: {
                    "course_id"?: string,"organization_id"?: string,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "course_enrollments_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    }
                  ]
                },"courses": {
                  Row: {
                    "active": boolean,"category": string,"club_id": string,"duration": number,"ends_on": string,"id": string,"level": string,"name": string,"organization_id": string,"start_time": string,"starts_on": string,"teacher_id": string,"weekdays": (number)[]
                  }
                  Insert: {
                    "active"?: boolean,"category": string,"club_id": string,"duration": number,"ends_on": string,"id"?: string,"level": string,"name": string,"organization_id": string,"start_time": string,"starts_on": string,"teacher_id": string,"weekdays": (number)[]
                  }
                  Update: {
                    "active"?: boolean,"category"?: string,"club_id"?: string,"duration"?: number,"ends_on"?: string,"id"?: string,"level"?: string,"name"?: string,"organization_id"?: string,"start_time"?: string,"starts_on"?: string,"teacher_id"?: string,"weekdays"?: (number)[]
                  }
                  Relationships: [
                    
                  ]
                },"group_members": {
                  Row: {
                    "group_id": string,"joined_on": string | null,"organization_id": string,"student_id": string
                  }
                  Insert: {
                    "group_id": string,"joined_on"?: string | null,"organization_id": string,"student_id": string
                  }
                  Update: {
                    "group_id"?: string,"joined_on"?: string | null,"organization_id"?: string,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "group_members_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"groups": {
                  Row: {
                    "active": boolean,"category": string,"club_id": string,"duration": number,"ends_on": string | null,"id": string,"level": string,"name": string,"organization_id": string,"start_time": string,"starts_on": string,"teacher_id": string,"weekday": number
                  }
                  Insert: {
                    "active"?: boolean,"category": string,"club_id": string,"duration": number,"ends_on"?: string | null,"id"?: string,"level": string,"name": string,"organization_id": string,"start_time": string,"starts_on": string,"teacher_id": string,"weekday": number
                  }
                  Update: {
                    "active"?: boolean,"category"?: string,"club_id"?: string,"duration"?: number,"ends_on"?: string | null,"id"?: string,"level"?: string,"name"?: string,"organization_id"?: string,"start_time"?: string,"starts_on"?: string,"teacher_id"?: string,"weekday"?: number
                  }
                  Relationships: [
                    
                  ]
                },"session_attendees": {
                  Row: {
                    "attendance": string,"organization_id": string,"origin": string,"session_id": string,"student_id": string
                  }
                  Insert: {
                    "attendance"?: string,"organization_id": string,"origin"?: string,"session_id": string,"student_id": string
                  }
                  Update: {
                    "attendance"?: string,"organization_id"?: string,"origin"?: string,"session_id"?: string,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "session_attendees_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "sessions"
      referencedColumns: ["id"]
    }
                  ]
                },"session_notes": {
                  Row: {
                    "body": string,"organization_id": string,"session_id": string,"updated_at": string,"updated_by": string | null,"updated_by_email": string | null
                  }
                  Insert: {
                    "body": string,"organization_id": string,"session_id": string,"updated_at"?: string,"updated_by"?: string | null,"updated_by_email"?: string | null
                  }
                  Update: {
                    "body"?: string,"organization_id"?: string,"session_id"?: string,"updated_at"?: string,"updated_by"?: string | null,"updated_by_email"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "session_notes_session_id_fkey"
      columns: ["session_id"]
isOneToOne: true
      referencedRelation: "sessions"
      referencedColumns: ["id"]
    }
                  ]
                },"sessions": {
                  Row: {
                    "cancel_reason": string | null,"category": string,"club_id": string,"course_id": string | null,"created_at": string,"credited_student_ids": (string)[] | null,"date": string,"duration": number,"group_id": string | null,"id": string,"kind": string,"level": string | null,"manual": boolean,"organization_id": string,"series_id": string | null,"start_time": string,"status": string,"teacher_id": string
                  }
                  Insert: {
                    "cancel_reason"?: string | null,"category": string,"club_id": string,"course_id"?: string | null,"created_at"?: string,"credited_student_ids"?: (string)[] | null,"date": string,"duration": number,"group_id"?: string | null,"id"?: string,"kind"?: string,"level"?: string | null,"manual"?: boolean,"organization_id": string,"series_id"?: string | null,"start_time": string,"status"?: string,"teacher_id": string
                  }
                  Update: {
                    "cancel_reason"?: string | null,"category"?: string,"club_id"?: string,"course_id"?: string | null,"created_at"?: string,"credited_student_ids"?: (string)[] | null,"date"?: string,"duration"?: number,"group_id"?: string | null,"id"?: string,"kind"?: string,"level"?: string | null,"manual"?: boolean,"organization_id"?: string,"series_id"?: string | null,"start_time"?: string,"status"?: string,"teacher_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sessions_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sessions_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"settings": {
                  Row: {
                    "organization_id": string,"season_end": string
                  }
                  Insert: {
                    "organization_id": string,"season_end": string
                  }
                  Update: {
                    "organization_id"?: string,"season_end"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            [_ in never]: never
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"core": {
          Tables: {
            "audit_log": {
                  Row: {
                    "at": string,"id": string,"op": string,"organization_id": string,"row_count": number,"row_ids": (string)[],"table_name": string,"user_email": string | null,"user_id": string | null
                  }
                  Insert: {
                    "at"?: string,"id"?: string,"op": string,"organization_id": string,"row_count": number,"row_ids"?: (string)[],"table_name": string,"user_email"?: string | null,"user_id"?: string | null
                  }
                  Update: {
                    "at"?: string,"id"?: string,"op"?: string,"organization_id"?: string,"row_count"?: number,"row_ids"?: (string)[],"table_name"?: string,"user_email"?: string | null,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_log_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"billing_accounts": {
                  Row: {
                    "id": string,"name": string,"organization_id": string
                  }
                  Insert: {
                    "id"?: string,"name": string,"organization_id": string
                  }
                  Update: {
                    "id"?: string,"name"?: string,"organization_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "billing_accounts_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"club_closures": {
                  Row: {
                    "club_id": string | null,"ends_on": string,"id": string,"organization_id": string,"reason": string,"starts_on": string
                  }
                  Insert: {
                    "club_id"?: string | null,"ends_on": string,"id"?: string,"organization_id": string,"reason": string,"starts_on": string
                  }
                  Update: {
                    "club_id"?: string | null,"ends_on"?: string,"id"?: string,"organization_id"?: string,"reason"?: string,"starts_on"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "club_closures_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_closures_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"clubs": {
                  Row: {
                    "active": boolean,"address": string,"amenities": (string)[],"city": string,"color": string,"court_price_cents": number,"courts": number,"created_at": string,"id": string,"maps_url": string,"name": string,"opening_hours": NonNullable<Json>,"organization_id": string,"phone": string,"photo": string,"postal_code": string,"website": string
                  }
                  Insert: {
                    "active"?: boolean,"address"?: string,"amenities"?: (string)[],"city"?: string,"color"?: string,"court_price_cents"?: number,"courts"?: number,"created_at"?: string,"id"?: string,"maps_url"?: string,"name": string,"opening_hours"?: NonNullable<Json>,"organization_id": string,"phone"?: string,"photo"?: string,"postal_code"?: string,"website"?: string
                  }
                  Update: {
                    "active"?: boolean,"address"?: string,"amenities"?: (string)[],"city"?: string,"color"?: string,"court_price_cents"?: number,"courts"?: number,"created_at"?: string,"id"?: string,"maps_url"?: string,"name"?: string,"opening_hours"?: NonNullable<Json>,"organization_id"?: string,"phone"?: string,"photo"?: string,"postal_code"?: string,"website"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "clubs_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"idempotency_keys": {
                  Row: {
                    "created_at": string,"key": string,"organization_id": string,"request_hash": string,"response": Json | null,"status": number | null,"user_id": string
                  }
                  Insert: {
                    "created_at"?: string,"key": string,"organization_id": string,"request_hash": string,"response"?: Json | null,"status"?: number | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"key"?: string,"organization_id"?: string,"request_hash"?: string,"response"?: Json | null,"status"?: number | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "idempotency_keys_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"organization_modules": {
                  Row: {
                    "enabled": boolean,"module_id": string,"organization_id": string
                  }
                  Insert: {
                    "enabled"?: boolean,"module_id": string,"organization_id": string
                  }
                  Update: {
                    "enabled"?: boolean,"module_id"?: string,"organization_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "organization_modules_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"organizations": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"slug": string,"timezone": string
                  }
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"slug": string,"timezone"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"slug"?: string,"timezone"?: string
                  }
                  Relationships: [
                    
                  ]
                },"student_clubs": {
                  Row: {
                    "club_id": string,"organization_id": string,"student_id": string
                  }
                  Insert: {
                    "club_id": string,"organization_id": string,"student_id": string
                  }
                  Update: {
                    "club_id"?: string,"organization_id"?: string,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_clubs_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "student_clubs_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "student_clubs_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"students": {
                  Row: {
                    "account_id": string,"active": boolean,"birth_date": string,"category": string,"club_id": string,"created_at": string,"email": string,"first_name": string,"gender": string,"guardian_name": string,"guardian_phone": string,"id": string,"last_name": string,"level": string,"needs_review": boolean,"organization_id": string,"phone": string
                  }
                  Insert: {
                    "account_id": string,"active"?: boolean,"birth_date": string,"category": string,"club_id": string,"created_at"?: string,"email"?: string,"first_name": string,"gender"?: string,"guardian_name"?: string,"guardian_phone"?: string,"id"?: string,"last_name"?: string,"level": string,"needs_review"?: boolean,"organization_id": string,"phone"?: string
                  }
                  Update: {
                    "account_id"?: string,"active"?: boolean,"birth_date"?: string,"category"?: string,"club_id"?: string,"created_at"?: string,"email"?: string,"first_name"?: string,"gender"?: string,"guardian_name"?: string,"guardian_phone"?: string,"id"?: string,"last_name"?: string,"level"?: string,"needs_review"?: boolean,"organization_id"?: string,"phone"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "students_account_id_fkey"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "billing_accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "students_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "students_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"teacher_clubs": {
                  Row: {
                    "club_id": string,"organization_id": string,"teacher_id": string
                  }
                  Insert: {
                    "club_id": string,"organization_id": string,"teacher_id": string
                  }
                  Update: {
                    "club_id"?: string,"organization_id"?: string,"teacher_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "teacher_clubs_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teacher_clubs_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teacher_clubs_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teachers"
      referencedColumns: ["id"]
    }
                  ]
                },"teachers": {
                  Row: {
                    "active": boolean,"created_at": string,"email": string,"first_name": string,"id": string,"last_name": string,"organization_id": string,"phone": string
                  }
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"email"?: string,"first_name": string,"id"?: string,"last_name"?: string,"organization_id": string,"phone"?: string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"email"?: string,"first_name"?: string,"id"?: string,"last_name"?: string,"organization_id"?: string,"phone"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "teachers_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            [_ in never]: never
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"payments": {
          Tables: {
            "age_segments": {
                  Row: {
                    "id": string,"max_age": number | null,"min_age": number,"name": string,"organization_id": string
                  }
                  Insert: {
                    "id"?: string,"max_age"?: number | null,"min_age": number,"name": string,"organization_id": string
                  }
                  Update: {
                    "id"?: string,"max_age"?: number | null,"min_age"?: number,"name"?: string,"organization_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"billing_settings": {
                  Row: {
                    "allowed_payment_methods": (string)[],"credit_reasons": (string)[],"included_per_weekly_class": number,"leave_notice_days": number,"organization_id": string
                  }
                  Insert: {
                    "allowed_payment_methods"?: (string)[],"credit_reasons"?: (string)[],"included_per_weekly_class"?: number,"leave_notice_days"?: number,"organization_id": string
                  }
                  Update: {
                    "allowed_payment_methods"?: (string)[],"credit_reasons"?: (string)[],"included_per_weekly_class"?: number,"leave_notice_days"?: number,"organization_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"course_rates": {
                  Row: {
                    "organization_id": string,"price_cents": number,"segment_id": string
                  }
                  Insert: {
                    "organization_id": string,"price_cents": number,"segment_id": string
                  }
                  Update: {
                    "organization_id"?: string,"price_cents"?: number,"segment_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "course_rates_segment_id_fkey"
      columns: ["segment_id"]
isOneToOne: true
      referencedRelation: "age_segments"
      referencedColumns: ["id"]
    }
                  ]
                },"extra_charges": {
                  Row: {
                    "account_id": string,"amount_cents": number,"course_id": string | null,"description": string,"id": string,"kind": string,"month": string,"organization_id": string,"session_id": string | null,"student_id": string
                  }
                  Insert: {
                    "account_id": string,"amount_cents": number,"course_id"?: string | null,"description": string,"id"?: string,"kind": string,"month": string,"organization_id": string,"session_id"?: string | null,"student_id": string
                  }
                  Update: {
                    "account_id"?: string,"amount_cents"?: number,"course_id"?: string | null,"description"?: string,"id"?: string,"kind"?: string,"month"?: string,"organization_id"?: string,"session_id"?: string | null,"student_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"extra_rates": {
                  Row: {
                    "drop_in_cents": number,"organization_id": string,"private_min_age": number,"private_one_cents": number,"private_two_cents": number
                  }
                  Insert: {
                    "drop_in_cents"?: number,"organization_id": string,"private_min_age"?: number,"private_one_cents"?: number,"private_two_cents"?: number
                  }
                  Update: {
                    "drop_in_cents"?: number,"organization_id"?: string,"private_min_age"?: number,"private_one_cents"?: number,"private_two_cents"?: number
                  }
                  Relationships: [
                    
                  ]
                },"individual_rates": {
                  Row: {
                    "classes_per_week": number,"monthly_cents": number,"organization_id": string,"segment_id": string
                  }
                  Insert: {
                    "classes_per_week": number,"monthly_cents": number,"organization_id": string,"segment_id": string
                  }
                  Update: {
                    "classes_per_week"?: number,"monthly_cents"?: number,"organization_id"?: string,"segment_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "individual_rates_segment_id_fkey"
      columns: ["segment_id"]
isOneToOne: false
      referencedRelation: "age_segments"
      referencedColumns: ["id"]
    }
                  ]
                },"pack_offers": {
                  Row: {
                    "active": boolean,"classes_per_week": number,"composition": NonNullable<Json>,"id": string,"name": string,"organization_id": string,"price_cents": number,"scope": string
                  }
                  Insert: {
                    "active"?: boolean,"classes_per_week"?: number,"composition": NonNullable<Json>,"id"?: string,"name": string,"organization_id": string,"price_cents": number,"scope"?: string
                  }
                  Update: {
                    "active"?: boolean,"classes_per_week"?: number,"composition"?: NonNullable<Json>,"id"?: string,"name"?: string,"organization_id"?: string,"price_cents"?: number,"scope"?: string
                  }
                  Relationships: [
                    
                  ]
                },"payments": {
                  Row: {
                    "account_id": string,"amount_cents": number,"created_at": string,"created_by": string | null,"created_by_email": string | null,"id": string,"method": string,"month": string,"organization_id": string,"paid_on": string,"reverses_id": string | null,"void_reason": string
                  }
                  Insert: {
                    "account_id": string,"amount_cents": number,"created_at"?: string,"created_by"?: string | null,"created_by_email"?: string | null,"id"?: string,"method": string,"month": string,"organization_id": string,"paid_on": string,"reverses_id"?: string | null,"void_reason"?: string
                  }
                  Update: {
                    "account_id"?: string,"amount_cents"?: number,"created_at"?: string,"created_by"?: string | null,"created_by_email"?: string | null,"id"?: string,"method"?: string,"month"?: string,"organization_id"?: string,"paid_on"?: string,"reverses_id"?: string | null,"void_reason"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_reverses_id_fkey"
      columns: ["reverses_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["id"]
    }
                  ]
                },"rate_overrides": {
                  Row: {
                    "amount_cents": number,"from_month": string,"id": string,"organization_id": string,"reason": string,"scope": string,"target_id": string,"to_month": string
                  }
                  Insert: {
                    "amount_cents": number,"from_month": string,"id"?: string,"organization_id": string,"reason": string,"scope": string,"target_id": string,"to_month"?: string
                  }
                  Update: {
                    "amount_cents"?: number,"from_month"?: string,"id"?: string,"organization_id"?: string,"reason"?: string,"scope"?: string,"target_id"?: string,"to_month"?: string
                  }
                  Relationships: [
                    
                  ]
                },"teacher_pay_rates": {
                  Row: {
                    "at_or_above_cents": number,"below_cents": number,"category": string,"organization_id": string,"threshold": number
                  }
                  Insert: {
                    "at_or_above_cents"?: number,"below_cents"?: number,"category": string,"organization_id": string,"threshold"?: number
                  }
                  Update: {
                    "at_or_above_cents"?: number,"below_cents"?: number,"category"?: string,"organization_id"?: string,"threshold"?: number
                  }
                  Relationships: [
                    
                  ]
                },"teacher_settlements": {
                  Row: {
                    "amount_cents": number,"created_at": string,"created_by": string | null,"created_by_email": string | null,"hours": number,"id": string,"month": string,"organization_id": string,"paid_on": string,"sessions": number,"teacher_id": string
                  }
                  Insert: {
                    "amount_cents": number,"created_at"?: string,"created_by"?: string | null,"created_by_email"?: string | null,"hours": number,"id"?: string,"month": string,"organization_id": string,"paid_on": string,"sessions": number,"teacher_id": string
                  }
                  Update: {
                    "amount_cents"?: number,"created_at"?: string,"created_by"?: string | null,"created_by_email"?: string | null,"hours"?: number,"id"?: string,"month"?: string,"organization_id"?: string,"paid_on"?: string,"sessions"?: number,"teacher_id"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            [_ in never]: never
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "app_migrations": {
                  Row: {
                    "applied_at": string,"name": string
                  }
                  Insert: {
                    "applied_at"?: string,"name": string
                  }
                  Update: {
                    "applied_at"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "apply_changes":
{ Args: { "changes": Json }; Returns: undefined
                           },
"apply_changes_as":
{ Args: { "changes": Json,"p_actor": string,"p_email": string,"p_org": string }; Returns: undefined
                           },
"load_app_data":
{ Args: { "p_from_date": string,"p_from_month": string,"p_org": string }; Returns: Json
                           },
"rate_limit_hit":
{ Args: { "p_key": string,"p_max": number,"p_window_seconds": number }; Returns: {
              "allowed": boolean,"remaining": number,"reset_seconds": number
            }[]
                           },
"save_session_note":
{ Args: { "p_actor": string,"p_body": string,"p_email": string,"p_expected": string,"p_org": string,"p_session": string }; Returns: {
              "body": string,"updated_at": string,"updated_by_email": string
            }[]
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"tournaments": {
          Tables: {
            "entries": {
                  Row: {
                    "created_at": string,"created_by": string | null,"created_by_email": string | null,"event_id": string,"id": string,"organization_id": string,"status": string
                  }
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"created_by_email"?: string | null,"event_id": string,"id"?: string,"organization_id": string,"status": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"created_by_email"?: string | null,"event_id"?: string,"id"?: string,"organization_id"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "entries_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    }
                  ]
                },"events": {
                  Row: {
                    "cancel_reason": string | null,"club_id": string,"created_at": string,"created_by": string | null,"date": string,"deadline_date": string,"deadline_time": string,"description": string,"end_date": string | null,"format": string,"id": string,"kind": string,"max_participants": number,"min_participants": number,"organization_id": string,"poster_url": string,"price_cents": number,"start_time": string,"status": string,"title": string
                  }
                  Insert: {
                    "cancel_reason"?: string | null,"club_id": string,"created_at"?: string,"created_by"?: string | null,"date": string,"deadline_date": string,"deadline_time"?: string,"description"?: string,"end_date"?: string | null,"format": string,"id"?: string,"kind": string,"max_participants": number,"min_participants": number,"organization_id": string,"poster_url"?: string,"price_cents"?: number,"start_time": string,"status"?: string,"title": string
                  }
                  Update: {
                    "cancel_reason"?: string | null,"club_id"?: string,"created_at"?: string,"created_by"?: string | null,"date"?: string,"deadline_date"?: string,"deadline_time"?: string,"description"?: string,"end_date"?: string | null,"format"?: string,"id"?: string,"kind"?: string,"max_participants"?: number,"min_participants"?: number,"organization_id"?: string,"poster_url"?: string,"price_cents"?: number,"start_time"?: string,"status"?: string,"title"?: string
                  }
                  Relationships: [
                    
                  ]
                },"players": {
                  Row: {
                    "entry_id": string,"event_id": string,"guest_name": string | null,"guest_phone": string | null,"id": string,"organization_id": string,"slot": number,"student_id": string | null
                  }
                  Insert: {
                    "entry_id": string,"event_id": string,"guest_name"?: string | null,"guest_phone"?: string | null,"id"?: string,"organization_id": string,"slot": number,"student_id"?: string | null
                  }
                  Update: {
                    "entry_id"?: string,"event_id"?: string,"guest_name"?: string | null,"guest_phone"?: string | null,"id"?: string,"organization_id"?: string,"slot"?: number,"student_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "players_entry_id_fkey"
      columns: ["entry_id"]
isOneToOne: false
      referencedRelation: "entries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "players_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "audit":
{ Args: { "p_actor": string,"p_email": string,"p_id": string,"p_op": string,"p_org": string,"p_table": string }; Returns: undefined
                           },
"confirmed_players":
{ Args: { "p_event": string }; Returns: number
                           },
"enroll":
{ Args: { "p_actor": string,"p_email": string,"p_event": string,"p_org": string,"p_players": Json }; Returns: {
              "r_entry_id": string,"r_player_ids": (string)[],"r_status": string
            }[]
                           },
"pair_entries":
{ Args: { "p_a": string,"p_actor": string,"p_b": string,"p_email": string,"p_event": string,"p_org": string }; Returns: string
                           },
"promote_waitlist":
{ Args: { "p_event": string }; Returns: number
                           },
"reconcile":
{ Args: { "p_event": string,"p_org": string }; Returns: number
                           },
"remove_entry":
{ Args: { "p_actor": string,"p_email": string,"p_entry": string,"p_event": string,"p_org": string }; Returns: number
                           },
"remove_player":
{ Args: { "p_actor": string,"p_email": string,"p_event": string,"p_org": string,"p_player": string }; Returns: number
                           },
"set_entry_status":
{ Args: { "p_actor": string,"p_email": string,"p_entry": string,"p_event": string,"p_org": string,"p_status": string }; Returns: undefined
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
  "classes": {
          Enums: {
            
          }
        },"core": {
          Enums: {
            
          }
        },"payments": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        },"tournaments": {
          Enums: {
            
          }
        }
} as const
