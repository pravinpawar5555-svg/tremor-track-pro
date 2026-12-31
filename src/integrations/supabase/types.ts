export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      billing_periods: {
        Row: {
          frequency: string
          hold_reason: string
          id: string
          invoice_comment: string
          invoice_date: string | null
          invoice_link: string
          invoice_no: string
          invoice_sent_date: string | null
          note: string
          period_end: string
          period_start: string
          plant_id: string
          po_ref: string
          report_ids: string[]
          reports_sent: number
          reports_total: number
          sent_at: string | null
          sent_by: string
          status: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          frequency: string
          hold_reason?: string
          id?: string
          invoice_comment?: string
          invoice_date?: string | null
          invoice_link?: string
          invoice_no?: string
          invoice_sent_date?: string | null
          note?: string
          period_end: string
          period_start: string
          plant_id: string
          po_ref?: string
          report_ids?: string[]
          reports_sent?: number
          reports_total?: number
          sent_at?: string | null
          sent_by?: string
          status?: string
          updated_at?: string
          updated_by?: string
        }
        Update: {
          frequency?: string
          hold_reason?: string
          id?: string
          invoice_comment?: string
          invoice_date?: string | null
          invoice_link?: string
          invoice_no?: string
          invoice_sent_date?: string | null
          note?: string
          period_end?: string
          period_start?: string
          plant_id?: string
          po_ref?: string
          report_ids?: string[]
          reports_sent?: number
          reports_total?: number
          sent_at?: string | null
          sent_by?: string
          status?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_periods_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
        ]
      }
      branches: {
        Row: {
          branch_name: string
          branch_rm_contact: string
          branch_rm_email: string
          branch_rm_name: string
          created_at: string
          ho_division_kam_id: string | null
          id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          branch_name: string
          branch_rm_contact?: string
          branch_rm_email?: string
          branch_rm_name?: string
          created_at?: string
          ho_division_kam_id?: string | null
          id?: string
          status?: string
          updated_at?: string
        }
        Update: {
          branch_name?: string
          branch_rm_contact?: string
          branch_rm_email?: string
          branch_rm_name?: string
          created_at?: string
          ho_division_kam_id?: string | null
          id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "branches_ho_division_kam_id_fkey"
            columns: ["ho_division_kam_id"]
            isOneToOne: false
            referencedRelation: "ho_division_kams"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_allocation_history: {
        Row: {
          backup_engineer_id: string | null
          backup_from: string | null
          backup_to: string | null
          changed_at: string
          changed_by: string
          effective_date: string
          id: string
          new_engineer_id: string | null
          plant_id: string
          previous_engineer_id: string | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          backup_engineer_id?: string | null
          backup_from?: string | null
          backup_to?: string | null
          changed_at?: string
          changed_by: string
          effective_date: string
          id?: string
          new_engineer_id?: string | null
          plant_id: string
          previous_engineer_id?: string | null
          reason: string
        }
        Update: {
          backup_engineer_id?: string | null
          backup_from?: string | null
          backup_to?: string | null
          changed_at?: string
          changed_by?: string
          effective_date?: string
          id?: string
          new_engineer_id?: string | null
          plant_id?: string
          previous_engineer_id?: string | null
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_allocation_history_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_communications: {
        Row: {
          action_required: boolean
          actions: NonNullable<Json>
          attachment_links: string
          comm_date: string
          comm_time: string
          comm_type: string
          contact_email: string
          contact_number: string
          contact_person: string
          created_at: string
          created_by: string
          customer_comments: string
          customer_commitment: string
          discussion_summary: string
          fm_representative: string
          fm_response: string
          follow_up_owner: string
          follow_up_status: string
          history: NonNullable<Json>
          id: string
          internal_note: string
          linked_reminder_id: string
          linked_task_id: string
          mode: string
          next_follow_up_date: string | null
          participants: string
          plant_id: string
          related_report_id: string
          related_ticket_id: string
          related_visit_id: string
          responsible_execution_id: string | null
          shared_technical: boolean
          subject: string
          successful_contact: boolean
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          action_required?: boolean
          actions?: NonNullable<Json>
          attachment_links?: string
          comm_date: string
          comm_time?: string
          comm_type?: string
          contact_email?: string
          contact_number?: string
          contact_person?: string
          created_at?: string
          created_by?: string
          customer_comments?: string
          customer_commitment?: string
          discussion_summary?: string
          fm_representative?: string
          fm_response?: string
          follow_up_owner?: string
          follow_up_status?: string
          history?: NonNullable<Json>
          id?: string
          internal_note?: string
          linked_reminder_id?: string
          linked_task_id?: string
          mode?: string
          next_follow_up_date?: string | null
          participants?: string
          plant_id: string
          related_report_id?: string
          related_ticket_id?: string
          related_visit_id?: string
          responsible_execution_id?: string | null
          shared_technical?: boolean
          subject?: string
          successful_contact?: boolean
          updated_at?: string
          updated_by?: string
        }
        Update: {
          action_required?: boolean
          actions?: NonNullable<Json>
          attachment_links?: string
          comm_date?: string
          comm_time?: string
          comm_type?: string
          contact_email?: string
          contact_number?: string
          contact_person?: string
          created_at?: string
          created_by?: string
          customer_comments?: string
          customer_commitment?: string
          discussion_summary?: string
          fm_representative?: string
          fm_response?: string
          follow_up_owner?: string
          follow_up_status?: string
          history?: NonNullable<Json>
          id?: string
          internal_note?: string
          linked_reminder_id?: string
          linked_task_id?: string
          mode?: string
          next_follow_up_date?: string | null
          participants?: string
          plant_id?: string
          related_report_id?: string
          related_ticket_id?: string
          related_visit_id?: string
          responsible_execution_id?: string | null
          shared_technical?: boolean
          subject?: string
          successful_contact?: boolean
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_communications_responsible_execution_id_fkey"
            columns: ["responsible_execution_id"]
            isOneToOne: false
            referencedRelation: "execution_engineers"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_contacts: {
        Row: {
          active: boolean
          alternate_phone: string
          area: string
          created_at: string
          created_by: string | null
          department: string
          email: string
          id: string
          is_primary: boolean
          name: string
          notes: string
          phone: string
          plant_id: string
          position: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          alternate_phone?: string
          area?: string
          created_at?: string
          created_by?: string | null
          department?: string
          email?: string
          id?: string
          is_primary?: boolean
          name: string
          notes?: string
          phone?: string
          plant_id: string
          position?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          alternate_phone?: string
          area?: string
          created_at?: string
          created_by?: string | null
          department?: string
          email?: string
          id?: string
          is_primary?: boolean
          name?: string
          notes?: string
          phone?: string
          plant_id?: string
          position?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_contacts_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_support_notifications: {
        Row: {
          created_at: string
          id: string
          plant_id: string
          request_id: string | null
          seen_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          plant_id: string
          request_id?: string | null
          seen_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          plant_id?: string
          request_id?: string | null
          seen_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_support_notifications_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_support_notifications_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "technical_support_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_updates: {
        Row: {
          abnormal: number
          created_at: string
          date: string
          engineer_id: string
          id: string
          machines_checked: number
          new_high_risk: number
          plant_id: string
          remark: string
          repeat_high_risk: number
          submitted_at: string
        }
        ComputedFields: never
        Insert: {
          abnormal?: number
          created_at?: string
          date: string
          engineer_id?: string
          id: string
          machines_checked?: number
          new_high_risk?: number
          plant_id?: string
          remark?: string
          repeat_high_risk?: number
          submitted_at?: string
        }
        Update: {
          abnormal?: number
          created_at?: string
          date?: string
          engineer_id?: string
          id?: string
          machines_checked?: number
          new_high_risk?: number
          plant_id?: string
          remark?: string
          repeat_high_risk?: number
          submitted_at?: string
        }
        Relationships: []
      }
      day_closures: {
        Row: {
          assigned: number
          carried: number
          closed_at: string
          completed: number
          engineer_id: string
          id: string
          note: string
          remaining: number
          waiting: number
          work_date: string
          work_domain: string
        }
        ComputedFields: never
        Insert: {
          assigned?: number
          carried?: number
          closed_at?: string
          completed?: number
          engineer_id: string
          id?: string
          note?: string
          remaining?: number
          waiting?: number
          work_date: string
          work_domain?: string
        }
        Update: {
          assigned?: number
          carried?: number
          closed_at?: string
          completed?: number
          engineer_id?: string
          id?: string
          note?: string
          remaining?: number
          waiting?: number
          work_date?: string
          work_domain?: string
        }
        Relationships: []
      }
      engineer_leaves: {
        Row: {
          created_at: string
          created_by: string
          end_date: string
          id: string
          note: string
          person_id: string
          reason: string
          reviewed_by: string
          start_date: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          end_date: string
          id?: string
          note?: string
          person_id: string
          reason?: string
          reviewed_by?: string
          start_date: string
          status?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          end_date?: string
          id?: string
          note?: string
          person_id?: string
          reason?: string
          reviewed_by?: string
          start_date?: string
          status?: string
        }
        Relationships: []
      }
      engineers: {
        Row: {
          created_at: string
          id: string
          initials: string
          name: string
          role: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          initials?: string
          name: string
          role?: string
        }
        Update: {
          created_at?: string
          id?: string
          initials?: string
          name?: string
          role?: string
        }
        Relationships: []
      }
      execution_activity: {
        Row: {
          by_user: string
          created_at: string
          id: string
          job_id: string
          kind: string
          text: string
        }
        ComputedFields: never
        Insert: {
          by_user?: string
          created_at?: string
          id?: string
          job_id: string
          kind?: string
          text?: string
        }
        Update: {
          by_user?: string
          created_at?: string
          id?: string
          job_id?: string
          kind?: string
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "execution_activity_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "execution_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      execution_daily_activities: {
        Row: {
          activity_date: string
          activity_type: string
          actual_output: string
          attachments: string
          category: string
          correction_note: string
          created_at: string
          customer_name: string
          end_time: string
          engineer_id: string
          follow_up_date: string | null
          history: NonNullable<Json>
          id: string
          location_type: string
          next_action: string
          original_date: string
          pending_points: string
          planned_work: string
          plant_id: string | null
          related_job_id: string | null
          start_time: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activity_date?: string
          activity_type?: string
          actual_output?: string
          attachments?: string
          category?: string
          correction_note?: string
          created_at?: string
          customer_name?: string
          end_time?: string
          engineer_id: string
          follow_up_date?: string | null
          history?: NonNullable<Json>
          id?: string
          location_type?: string
          next_action?: string
          original_date?: string
          pending_points?: string
          planned_work?: string
          plant_id?: string | null
          related_job_id?: string | null
          start_time?: string
          status?: string
          updated_at?: string
        }
        Update: {
          activity_date?: string
          activity_type?: string
          actual_output?: string
          attachments?: string
          category?: string
          correction_note?: string
          created_at?: string
          customer_name?: string
          end_time?: string
          engineer_id?: string
          follow_up_date?: string | null
          history?: NonNullable<Json>
          id?: string
          location_type?: string
          next_action?: string
          original_date?: string
          pending_points?: string
          planned_work?: string
          plant_id?: string | null
          related_job_id?: string | null
          start_time?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "execution_daily_activities_engineer_id_fkey"
            columns: ["engineer_id"]
            isOneToOne: false
            referencedRelation: "execution_engineers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "execution_daily_activities_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "execution_daily_activities_related_job_id_fkey"
            columns: ["related_job_id"]
            isOneToOne: false
            referencedRelation: "execution_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      execution_daily_updates: {
        Row: {
          attachment_link: string
          created_at: string
          created_by: string
          id: string
          job_id: string
          pending_next_action: string
          remark: string
          work_completed: string
          work_date: string
        }
        ComputedFields: never
        Insert: {
          attachment_link?: string
          created_at?: string
          created_by?: string
          id?: string
          job_id: string
          pending_next_action?: string
          remark?: string
          work_completed?: string
          work_date: string
        }
        Update: {
          attachment_link?: string
          created_at?: string
          created_by?: string
          id?: string
          job_id?: string
          pending_next_action?: string
          remark?: string
          work_completed?: string
          work_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "execution_daily_updates_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "execution_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      execution_day_submissions: {
        Row: {
          engineer_id: string
          history: NonNullable<Json>
          id: string
          note: string
          submitted_at: string
          updated_at: string | null
          work_date: string
        }
        ComputedFields: never
        Insert: {
          engineer_id: string
          history?: NonNullable<Json>
          id?: string
          note?: string
          submitted_at?: string
          updated_at?: string | null
          work_date?: string
        }
        Update: {
          engineer_id?: string
          history?: NonNullable<Json>
          id?: string
          note?: string
          submitted_at?: string
          updated_at?: string | null
          work_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "execution_day_submissions_engineer_id_fkey"
            columns: ["engineer_id"]
            isOneToOne: false
            referencedRelation: "execution_engineers"
            referencedColumns: ["id"]
          },
        ]
      }
      execution_engineers: {
        Row: {
          branch: string
          created_at: string
          email: string
          employee_id: string
          id: string
          linked_user_id: string
          mobile: string
          name: string
          role: string
          status: string
        }
        ComputedFields: never
        Insert: {
          branch?: string
          created_at?: string
          email?: string
          employee_id?: string
          id?: string
          linked_user_id?: string
          mobile?: string
          name: string
          role?: string
          status?: string
        }
        Update: {
          branch?: string
          created_at?: string
          email?: string
          employee_id?: string
          id?: string
          linked_user_id?: string
          mobile?: string
          name?: string
          role?: string
          status?: string
        }
        Relationships: []
      }
      execution_jobs: {
        Row: {
          actual_end_date: string | null
          actual_start_date: string | null
          aip_generated: string
          assigned_engineer_id: string
          comments: string
          completed_at: string | null
          completed_by: string
          configuration_completed: string
          contact_number: string
          contact_person: string
          coordination_notes: string
          created_at: string
          created_by: string
          customer_confirmation: string
          customer_name: string
          email: string
          engineer_ids: string[]
          expected_execution_date: string | null
          id: string
          installation_type: string
          kickoff_completed: string
          links: NonNullable<Json>
          location: string
          machines_covered: number
          material_readiness: string
          next_planned_date: string | null
          notes: string
          pending_reason: string
          pending_remark: string
          planned_end_date: string | null
          planned_machines: number
          planned_sensors: number
          planned_start_date: string | null
          plant_id: string
          plant_name: string
          priority: string
          removal_completed_date: string | null
          removal_notes: string
          removal_planned_date: string | null
          report_link: string
          schedule_notes: string
          secondary_engineer_id: string
          sensors_installed: number
          sensors_removed: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actual_end_date?: string | null
          actual_start_date?: string | null
          aip_generated?: string
          assigned_engineer_id?: string
          comments?: string
          completed_at?: string | null
          completed_by?: string
          configuration_completed?: string
          contact_number?: string
          contact_person?: string
          coordination_notes?: string
          created_at?: string
          created_by?: string
          customer_confirmation?: string
          customer_name?: string
          email?: string
          engineer_ids?: string[]
          expected_execution_date?: string | null
          id?: string
          installation_type?: string
          kickoff_completed?: string
          links?: NonNullable<Json>
          location?: string
          machines_covered?: number
          material_readiness?: string
          next_planned_date?: string | null
          notes?: string
          pending_reason?: string
          pending_remark?: string
          planned_end_date?: string | null
          planned_machines?: number
          planned_sensors?: number
          planned_start_date?: string | null
          plant_id?: string
          plant_name?: string
          priority?: string
          removal_completed_date?: string | null
          removal_notes?: string
          removal_planned_date?: string | null
          report_link?: string
          schedule_notes?: string
          secondary_engineer_id?: string
          sensors_installed?: number
          sensors_removed?: number
          status?: string
          updated_at?: string
        }
        Update: {
          actual_end_date?: string | null
          actual_start_date?: string | null
          aip_generated?: string
          assigned_engineer_id?: string
          comments?: string
          completed_at?: string | null
          completed_by?: string
          configuration_completed?: string
          contact_number?: string
          contact_person?: string
          coordination_notes?: string
          created_at?: string
          created_by?: string
          customer_confirmation?: string
          customer_name?: string
          email?: string
          engineer_ids?: string[]
          expected_execution_date?: string | null
          id?: string
          installation_type?: string
          kickoff_completed?: string
          links?: NonNullable<Json>
          location?: string
          machines_covered?: number
          material_readiness?: string
          next_planned_date?: string | null
          notes?: string
          pending_reason?: string
          pending_remark?: string
          planned_end_date?: string | null
          planned_machines?: number
          planned_sensors?: number
          planned_start_date?: string | null
          plant_id?: string
          plant_name?: string
          priority?: string
          removal_completed_date?: string | null
          removal_notes?: string
          removal_planned_date?: string | null
          report_link?: string
          schedule_notes?: string
          secondary_engineer_id?: string
          sensors_installed?: number
          sensors_removed?: number
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      execution_site_visits: {
        Row: {
          actual_output: string
          archived: boolean
          attachment_link: string
          created_at: string
          created_by: string
          end_time: string
          engineer_ids: string[]
          gateways_installed: number
          id: string
          issues_resolved: number
          location: string
          machines_covered: number
          next_action: string
          notes: string
          outcome: string
          pending_points: string
          plant_id: string
          purpose: string
          related_job_id: string
          sensors_collected: number
          sensors_delivered: number
          sensors_installed: number
          sensors_removed: number
          sensors_replaced: number
          start_time: string
          updated_at: string
          visit_date: string
          visit_type: string
        }
        ComputedFields: never
        Insert: {
          actual_output?: string
          archived?: boolean
          attachment_link?: string
          created_at?: string
          created_by?: string
          end_time?: string
          engineer_ids?: string[]
          gateways_installed?: number
          id?: string
          issues_resolved?: number
          location?: string
          machines_covered?: number
          next_action?: string
          notes?: string
          outcome?: string
          pending_points?: string
          plant_id?: string
          purpose?: string
          related_job_id?: string
          sensors_collected?: number
          sensors_delivered?: number
          sensors_installed?: number
          sensors_removed?: number
          sensors_replaced?: number
          start_time?: string
          updated_at?: string
          visit_date?: string
          visit_type?: string
        }
        Update: {
          actual_output?: string
          archived?: boolean
          attachment_link?: string
          created_at?: string
          created_by?: string
          end_time?: string
          engineer_ids?: string[]
          gateways_installed?: number
          id?: string
          issues_resolved?: number
          location?: string
          machines_covered?: number
          next_action?: string
          notes?: string
          outcome?: string
          pending_points?: string
          plant_id?: string
          purpose?: string
          related_job_id?: string
          sensors_collected?: number
          sensors_delivered?: number
          sensors_installed?: number
          sensors_removed?: number
          sensors_replaced?: number
          start_time?: string
          updated_at?: string
          visit_date?: string
          visit_type?: string
        }
        Relationships: []
      }
      ho_division_kams: {
        Row: {
          created_at: string
          email: string
          id: string
          mobile: string
          name: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string
          id?: string
          mobile?: string
          name: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          mobile?: string
          name?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      measurement_points: {
        Row: {
          bearing_no: string
          component: string
          created_at: string
          created_by: string
          id: string
          machine_id: string
          name: string
          notes: string
          orientation: string
          plant_id: string
          position: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bearing_no?: string
          component?: string
          created_at?: string
          created_by?: string
          id?: string
          machine_id: string
          name: string
          notes?: string
          orientation?: string
          plant_id: string
          position?: string
          status?: string
          updated_at?: string
        }
        Update: {
          bearing_no?: string
          component?: string
          created_at?: string
          created_by?: string
          id?: string
          machine_id?: string
          name?: string
          notes?: string
          orientation?: string
          plant_id?: string
          position?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "measurement_points_machine_id_fkey"
            columns: ["machine_id"]
            isOneToOne: false
            referencedRelation: "plant_machines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "measurement_points_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          acked_by: string[]
          at: string
          author_id: string
          created_at: string
          date: string
          id: string
          read_by: string[]
          text: string
          thread: string
          work_domain: string
        }
        ComputedFields: never
        Insert: {
          acked_by?: string[]
          at?: string
          author_id?: string
          created_at?: string
          date: string
          id: string
          read_by?: string[]
          text?: string
          thread: string
          work_domain?: string
        }
        Update: {
          acked_by?: string[]
          at?: string
          author_id?: string
          created_at?: string
          date?: string
          id?: string
          read_by?: string[]
          text?: string
          thread?: string
          work_domain?: string
        }
        Relationships: []
      }
      opportunities: {
        Row: {
          archived: boolean
          attachment_links: string
          branch_id: string
          closed_at: string | null
          contact_email: string
          contact_mobile: string
          contact_name: string
          created_at: string
          created_by: string
          created_by_domain: string
          cs_handover: NonNullable<Json>
          customer_name: string
          customer_success_engineer_id: string
          estimated_value: number | null
          exec_handover: NonNullable<Json>
          exhibition_location: string
          exhibition_name: string
          expected_date: string | null
          expected_machine_qty: number
          expected_sensor_qty: number
          hold_reason: string
          hold_review_date: string | null
          id: string
          lead_source: string
          lead_source_other: string
          location: string
          lost_reason: string
          lost_remark: string
          next_action: string
          next_action_date: string | null
          next_action_owner: string
          notes: string
          opportunity_number: string
          opportunity_type: string
          plant_id: string
          plant_name: string
          priority: string
          related_execution_job_id: string
          requirement_summary: string
          sales_engineer_id: string
          sales_visit_id: string | null
          stage: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          attachment_links?: string
          branch_id?: string
          closed_at?: string | null
          contact_email?: string
          contact_mobile?: string
          contact_name?: string
          created_at?: string
          created_by?: string
          created_by_domain?: string
          cs_handover?: NonNullable<Json>
          customer_name?: string
          customer_success_engineer_id?: string
          estimated_value?: number | null
          exec_handover?: NonNullable<Json>
          exhibition_location?: string
          exhibition_name?: string
          expected_date?: string | null
          expected_machine_qty?: number
          expected_sensor_qty?: number
          hold_reason?: string
          hold_review_date?: string | null
          id?: string
          lead_source?: string
          lead_source_other?: string
          location?: string
          lost_reason?: string
          lost_remark?: string
          next_action?: string
          next_action_date?: string | null
          next_action_owner?: string
          notes?: string
          opportunity_number?: string
          opportunity_type?: string
          plant_id?: string
          plant_name?: string
          priority?: string
          related_execution_job_id?: string
          requirement_summary?: string
          sales_engineer_id?: string
          sales_visit_id?: string | null
          stage?: string
          updated_at?: string
          updated_by?: string
        }
        Update: {
          archived?: boolean
          attachment_links?: string
          branch_id?: string
          closed_at?: string | null
          contact_email?: string
          contact_mobile?: string
          contact_name?: string
          created_at?: string
          created_by?: string
          created_by_domain?: string
          cs_handover?: NonNullable<Json>
          customer_name?: string
          customer_success_engineer_id?: string
          estimated_value?: number | null
          exec_handover?: NonNullable<Json>
          exhibition_location?: string
          exhibition_name?: string
          expected_date?: string | null
          expected_machine_qty?: number
          expected_sensor_qty?: number
          hold_reason?: string
          hold_review_date?: string | null
          id?: string
          lead_source?: string
          lead_source_other?: string
          location?: string
          lost_reason?: string
          lost_remark?: string
          next_action?: string
          next_action_date?: string | null
          next_action_owner?: string
          notes?: string
          opportunity_number?: string
          opportunity_type?: string
          plant_id?: string
          plant_name?: string
          priority?: string
          related_execution_job_id?: string
          requirement_summary?: string
          sales_engineer_id?: string
          sales_visit_id?: string | null
          stage?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: []
      }
      opportunity_activity: {
        Row: {
          by_user: string
          created_at: string
          id: string
          kind: string
          opportunity_id: string
          text: string
        }
        ComputedFields: never
        Insert: {
          by_user?: string
          created_at?: string
          id?: string
          kind?: string
          opportunity_id: string
          text?: string
        }
        Update: {
          by_user?: string
          created_at?: string
          id?: string
          kind?: string
          opportunity_id?: string
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "opportunity_activity_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      ownership_audit: {
        Row: {
          changed_at: string
          changed_by: string
          entity: string
          entity_id: string
          entity_name: string
          field: string
          id: string
          new_value: string
          old_value: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string
          entity: string
          entity_id: string
          entity_name?: string
          field: string
          id?: string
          new_value?: string
          old_value?: string
        }
        Update: {
          changed_at?: string
          changed_by?: string
          entity?: string
          entity_id?: string
          entity_name?: string
          field?: string
          id?: string
          new_value?: string
          old_value?: string
        }
        Relationships: []
      }
      permission_audit: {
        Row: {
          changed_at: string
          changed_by: string
          id: string
          new_value: string
          old_value: string
          setting: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string
          id?: string
          new_value?: string
          old_value?: string
          setting: string
        }
        Update: {
          changed_at?: string
          changed_by?: string
          id?: string
          new_value?: string
          old_value?: string
          setting?: string
        }
        Relationships: []
      }
      plant_areas: {
        Row: {
          code: string
          created_at: string
          created_by: string
          description: string
          id: string
          name: string
          plant_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code?: string
          created_at?: string
          created_by?: string
          description?: string
          id?: string
          name: string
          plant_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string
          description?: string
          id?: string
          name?: string
          plant_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "plant_areas_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
        ]
      }
      plant_billing: {
        Row: {
          contact_email: string
          contact_name: string
          frequency: string
          model: string
          note: string
          plant_id: string
          po_ref: string
          report_required: boolean
          start_date: string | null
          status: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          contact_email?: string
          contact_name?: string
          frequency?: string
          model?: string
          note?: string
          plant_id: string
          po_ref?: string
          report_required?: boolean
          start_date?: string | null
          status?: string
          updated_at?: string
          updated_by?: string
        }
        Update: {
          contact_email?: string
          contact_name?: string
          frequency?: string
          model?: string
          note?: string
          plant_id?: string
          po_ref?: string
          report_required?: boolean
          start_date?: string | null
          status?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "plant_billing_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: true
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
        ]
      }
      plant_gateways: {
        Row: {
          area_id: string | null
          connectivity: string
          created_at: string
          created_by: string
          firmware: string
          id: string
          install_date: string | null
          ip_address: string
          location: string
          model: string
          name: string
          network_type: string
          notes: string
          plant_id: string
          serial_no: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          area_id?: string | null
          connectivity?: string
          created_at?: string
          created_by?: string
          firmware?: string
          id?: string
          install_date?: string | null
          ip_address?: string
          location?: string
          model?: string
          name: string
          network_type?: string
          notes?: string
          plant_id: string
          serial_no: string
          status?: string
          updated_at?: string
        }
        Update: {
          area_id?: string | null
          connectivity?: string
          created_at?: string
          created_by?: string
          firmware?: string
          id?: string
          install_date?: string | null
          ip_address?: string
          location?: string
          model?: string
          name?: string
          network_type?: string
          notes?: string
          plant_id?: string
          serial_no?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "plant_gateways_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "plant_areas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plant_gateways_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
        ]
      }
      plant_machines: {
        Row: {
          area_id: string
          created_at: string
          created_by: string
          criticality: string
          id: string
          machine_type: string
          manufacturer: string
          model: string
          name: string
          notes: string
          operating_rpm: string
          plant_id: string
          rated_kw: string
          rated_rpm: string
          status: string
          tag: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          area_id: string
          created_at?: string
          created_by?: string
          criticality?: string
          id?: string
          machine_type?: string
          manufacturer?: string
          model?: string
          name: string
          notes?: string
          operating_rpm?: string
          plant_id: string
          rated_kw?: string
          rated_rpm?: string
          status?: string
          tag?: string
          updated_at?: string
        }
        Update: {
          area_id?: string
          created_at?: string
          created_by?: string
          criticality?: string
          id?: string
          machine_type?: string
          manufacturer?: string
          model?: string
          name?: string
          notes?: string
          operating_rpm?: string
          plant_id?: string
          rated_kw?: string
          rated_rpm?: string
          status?: string
          tag?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "plant_machines_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "plant_areas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plant_machines_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
        ]
      }
      plant_sensors: {
        Row: {
          battery: string
          comm_status: string
          commission_date: string | null
          created_at: string
          created_by: string
          firmware: string
          gateway_id: string | null
          id: string
          install_date: string | null
          model: string
          notes: string
          plant_id: string
          point_id: string | null
          removed_date: string | null
          replaced_by: string | null
          sensor_type: string
          serial_no: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          battery?: string
          comm_status?: string
          commission_date?: string | null
          created_at?: string
          created_by?: string
          firmware?: string
          gateway_id?: string | null
          id?: string
          install_date?: string | null
          model?: string
          notes?: string
          plant_id: string
          point_id?: string | null
          removed_date?: string | null
          replaced_by?: string | null
          sensor_type: string
          serial_no: string
          status?: string
          updated_at?: string
        }
        Update: {
          battery?: string
          comm_status?: string
          commission_date?: string | null
          created_at?: string
          created_by?: string
          firmware?: string
          gateway_id?: string | null
          id?: string
          install_date?: string | null
          model?: string
          notes?: string
          plant_id?: string
          point_id?: string | null
          removed_date?: string | null
          replaced_by?: string | null
          sensor_type?: string
          serial_no?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "plant_sensors_gateway_id_fkey"
            columns: ["gateway_id"]
            isOneToOne: false
            referencedRelation: "plant_gateways"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plant_sensors_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plant_sensors_point_id_fkey"
            columns: ["point_id"]
            isOneToOne: false
            referencedRelation: "measurement_points"
            referencedColumns: ["id"]
          },
        ]
      }
      plants: {
        Row: {
          amc_end: string | null
          amc_start: string | null
          assets: number
          backup_from: string | null
          backup_to: string | null
          branch_id: string
          category: string
          contact: string
          contact_cycle_days: number | null
          contact_cycle_monthly: boolean
          contact_cycle_start: string | null
          contact_phone: string
          created_at: string
          customer: string
          demo_removed_date: string | null
          engineer_id: string
          execution_backup_id: string | null
          execution_spoc_id: string | null
          frequencies: string[]
          id: string
          lifecycle_history: NonNullable<Json>
          lifecycle_note: string
          location: string
          machines: number
          name: string
          node_x: number
          node6: number
          operational_status: string
          sales_engineer_id: string
          sales_followup_date: string | null
          vibassist: number
        }
        ComputedFields: never
        Insert: {
          amc_end?: string | null
          amc_start?: string | null
          assets?: number
          backup_from?: string | null
          backup_to?: string | null
          branch_id?: string
          category?: string
          contact?: string
          contact_cycle_days?: number | null
          contact_cycle_monthly?: boolean
          contact_cycle_start?: string | null
          contact_phone?: string
          created_at?: string
          customer?: string
          demo_removed_date?: string | null
          engineer_id?: string
          execution_backup_id?: string | null
          execution_spoc_id?: string | null
          frequencies?: string[]
          id: string
          lifecycle_history?: NonNullable<Json>
          lifecycle_note?: string
          location?: string
          machines?: number
          name: string
          node_x?: number
          node6?: number
          operational_status?: string
          sales_engineer_id?: string
          sales_followup_date?: string | null
          vibassist?: number
        }
        Update: {
          amc_end?: string | null
          amc_start?: string | null
          assets?: number
          backup_from?: string | null
          backup_to?: string | null
          branch_id?: string
          category?: string
          contact?: string
          contact_cycle_days?: number | null
          contact_cycle_monthly?: boolean
          contact_cycle_start?: string | null
          contact_phone?: string
          created_at?: string
          customer?: string
          demo_removed_date?: string | null
          engineer_id?: string
          execution_backup_id?: string | null
          execution_spoc_id?: string | null
          frequencies?: string[]
          id?: string
          lifecycle_history?: NonNullable<Json>
          lifecycle_note?: string
          location?: string
          machines?: number
          name?: string
          node_x?: number
          node6?: number
          operational_status?: string
          sales_engineer_id?: string
          sales_followup_date?: string | null
          vibassist?: number
        }
        Relationships: [
          {
            foreignKeyName: "plants_execution_backup_id_fkey"
            columns: ["execution_backup_id"]
            isOneToOne: false
            referencedRelation: "execution_engineers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plants_execution_spoc_id_fkey"
            columns: ["execution_spoc_id"]
            isOneToOne: false
            referencedRelation: "execution_engineers"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          engineer_id: string
          full_name: string
          id: string
          phone: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string
          engineer_id?: string
          full_name?: string
          id: string
          phone?: string
          status?: string
        }
        Update: {
          created_at?: string
          email?: string
          engineer_id?: string
          full_name?: string
          id?: string
          phone?: string
          status?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_agent: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_agent?: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_agent?: string
          user_id?: string
        }
        Relationships: []
      }
      recurring_reports: {
        Row: {
          active: boolean
          created_at: string
          engineer_id: string
          id: string
          next_due: string
          plant_id: string
          type: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          engineer_id?: string
          id?: string
          next_due: string
          plant_id: string
          type?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          engineer_id?: string
          id?: string
          next_due?: string
          plant_id?: string
          type?: string
        }
        Relationships: []
      }
      reminder_rules: {
        Row: {
          allowed: boolean
          from_domain: string
          to_domain: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          allowed?: boolean
          from_domain: string
          to_domain: string
          updated_at?: string
          updated_by?: string
        }
        Update: {
          allowed?: boolean
          from_domain?: string
          to_domain?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: []
      }
      reminders: {
        Row: {
          completed_at: string | null
          created_at: string
          created_by: string
          description: string
          id: string
          notify: string
          plant_id: string
          remind_date: string
          remind_time: string
          seen_at: string | null
          status: string
          task_id: string
          title: string
          user_id: string
          work_domain: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          created_by?: string
          description?: string
          id?: string
          notify?: string
          plant_id?: string
          remind_date: string
          remind_time?: string
          seen_at?: string | null
          status?: string
          task_id?: string
          title: string
          user_id: string
          work_domain?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          created_by?: string
          description?: string
          id?: string
          notify?: string
          plant_id?: string
          remind_date?: string
          remind_time?: string
          seen_at?: string | null
          status?: string
          task_id?: string
          title?: string
          user_id?: string
          work_domain?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          by_engineer_id: string
          created_at: string
          doc_no: string
          due_date: string
          id: string
          period: string
          plant_id: string
          sent_date: string | null
          status: string
          type: string
        }
        ComputedFields: never
        Insert: {
          by_engineer_id?: string
          created_at?: string
          doc_no?: string
          due_date: string
          id: string
          period?: string
          plant_id?: string
          sent_date?: string | null
          status?: string
          type?: string
        }
        Update: {
          by_engineer_id?: string
          created_at?: string
          doc_no?: string
          due_date?: string
          id?: string
          period?: string
          plant_id?: string
          sent_date?: string | null
          status?: string
          type?: string
        }
        Relationships: []
      }
      role_permissions: {
        Row: {
          action: string
          level: string
          module: string
          role: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          action: string
          level?: string
          module: string
          role: string
          updated_at?: string
          updated_by?: string
        }
        Update: {
          action?: string
          level?: string
          module?: string
          role?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: []
      }
      sales_engineers: {
        Row: {
          branch_id: string | null
          created_at: string
          email: string
          employee_id: string
          id: string
          mobile: string
          name: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          created_at?: string
          email?: string
          employee_id?: string
          id?: string
          mobile?: string
          name: string
          status?: string
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          email?: string
          employee_id?: string
          id?: string
          mobile?: string
          name?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_engineers_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_visits: {
        Row: {
          actual_visit_date: string | null
          applications: string[]
          branch_id: string
          company_name: string
          contact_number: string
          contact_person: string
          created_at: string
          created_by: string | null
          customer_met: string
          customer_requirement: string
          customer_type: string
          discussion_summary: string
          email: string
          fm_participants: string
          history: NonNullable<Json>
          id: string
          location: string
          next_action: string
          next_followup_date: string | null
          next_step: string
          next_step_owner_id: string
          objective: string
          opportunity_id: string | null
          participants: NonNullable<Json>
          plant_id: string
          potential: string
          purpose: string
          reminder_id: string | null
          sales_engineer_id: string
          status: string
          updated_at: string
          visit_date: string
          visit_no: string
          visit_outcome: string
          visit_owner_id: string
          visit_with: string
        }
        ComputedFields: never
        Insert: {
          actual_visit_date?: string | null
          applications?: string[]
          branch_id?: string
          company_name?: string
          contact_number?: string
          contact_person?: string
          created_at?: string
          created_by?: string | null
          customer_met?: string
          customer_requirement?: string
          customer_type?: string
          discussion_summary?: string
          email?: string
          fm_participants?: string
          history?: NonNullable<Json>
          id?: string
          location?: string
          next_action?: string
          next_followup_date?: string | null
          next_step?: string
          next_step_owner_id?: string
          objective?: string
          opportunity_id?: string | null
          participants?: NonNullable<Json>
          plant_id?: string
          potential?: string
          purpose?: string
          reminder_id?: string | null
          sales_engineer_id?: string
          status?: string
          updated_at?: string
          visit_date: string
          visit_no?: string
          visit_outcome?: string
          visit_owner_id?: string
          visit_with?: string
        }
        Update: {
          actual_visit_date?: string | null
          applications?: string[]
          branch_id?: string
          company_name?: string
          contact_number?: string
          contact_person?: string
          created_at?: string
          created_by?: string | null
          customer_met?: string
          customer_requirement?: string
          customer_type?: string
          discussion_summary?: string
          email?: string
          fm_participants?: string
          history?: NonNullable<Json>
          id?: string
          location?: string
          next_action?: string
          next_followup_date?: string | null
          next_step?: string
          next_step_owner_id?: string
          objective?: string
          opportunity_id?: string | null
          participants?: NonNullable<Json>
          plant_id?: string
          potential?: string
          purpose?: string
          reminder_id?: string | null
          sales_engineer_id?: string
          status?: string
          updated_at?: string
          visit_date?: string
          visit_no?: string
          visit_outcome?: string
          visit_owner_id?: string
          visit_with?: string
        }
        Relationships: []
      }
      tasks: {
        Row: {
          activity: NonNullable<Json>
          assigned_by: string
          carry_forward_count: number
          completed_at: string | null
          completion_note: string
          created_at: string
          description: string
          due_date: string | null
          due_time: string
          engineer_id: string
          id: string
          original_date: string
          plant_id: string
          priority: string
          started_at: string | null
          status: string
          task_date: string
          task_type: string
          title: string
          updated_at: string
          waiting_reason: string
          work_domain: string
        }
        ComputedFields: never
        Insert: {
          activity?: NonNullable<Json>
          assigned_by?: string
          carry_forward_count?: number
          completed_at?: string | null
          completion_note?: string
          created_at?: string
          description?: string
          due_date?: string | null
          due_time?: string
          engineer_id: string
          id?: string
          original_date?: string
          plant_id?: string
          priority?: string
          started_at?: string | null
          status?: string
          task_date?: string
          task_type?: string
          title: string
          updated_at?: string
          waiting_reason?: string
          work_domain?: string
        }
        Update: {
          activity?: NonNullable<Json>
          assigned_by?: string
          carry_forward_count?: number
          completed_at?: string | null
          completion_note?: string
          created_at?: string
          description?: string
          due_date?: string | null
          due_time?: string
          engineer_id?: string
          id?: string
          original_date?: string
          plant_id?: string
          priority?: string
          started_at?: string | null
          status?: string
          task_date?: string
          task_type?: string
          title?: string
          updated_at?: string
          waiting_reason?: string
          work_domain?: string
        }
        Relationships: []
      }
      technical_events: {
        Row: {
          by_user: string
          created_at: string
          detail: NonNullable<Json>
          entity: string
          entity_id: string
          event_date: string
          id: string
          issue_type: string
          kind: string
          plant_id: string
          remark: string
        }
        ComputedFields: never
        Insert: {
          by_user?: string
          created_at?: string
          detail?: NonNullable<Json>
          entity: string
          entity_id: string
          event_date?: string
          id?: string
          issue_type?: string
          kind: string
          plant_id: string
          remark?: string
        }
        Update: {
          by_user?: string
          created_at?: string
          detail?: NonNullable<Json>
          entity?: string
          entity_id?: string
          event_date?: string
          id?: string
          issue_type?: string
          kind?: string
          plant_id?: string
          remark?: string
        }
        Relationships: [
          {
            foreignKeyName: "technical_events_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
        ]
      }
      technical_support_events: {
        Row: {
          action: string
          actor_id: string
          actor_name: string
          attachment_path: string
          created_at: string
          engineer_id: string | null
          follow_up_date: string | null
          id: string
          next_action: string
          remarks: string
          request_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          actor_name: string
          attachment_path?: string
          created_at?: string
          engineer_id?: string | null
          follow_up_date?: string | null
          id?: string
          next_action?: string
          remarks?: string
          request_id: string
          status: string
        }
        Update: {
          action?: string
          actor_id?: string
          actor_name?: string
          attachment_path?: string
          created_at?: string
          engineer_id?: string | null
          follow_up_date?: string | null
          id?: string
          next_action?: string
          remarks?: string
          request_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "technical_support_events_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "technical_support_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      technical_support_requests: {
        Row: {
          acknowledged_at: string | null
          affected: NonNullable<Json>
          assigned_at: string | null
          assigned_engineer_id: string | null
          closed_at: string | null
          created_at: string
          description: string
          expected_action: string
          first_action_at: string | null
          follow_up_date: string | null
          id: string
          issue_category: string
          next_action: string
          plant_id: string
          priority: string
          raised_by: string
          required_by: string | null
          resolution: string
          resolved_at: string | null
          status: string
          updated_at: string
          verified_at: string | null
          verifier_id: string | null
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          affected?: NonNullable<Json>
          assigned_at?: string | null
          assigned_engineer_id?: string | null
          closed_at?: string | null
          created_at?: string
          description: string
          expected_action?: string
          first_action_at?: string | null
          follow_up_date?: string | null
          id: string
          issue_category: string
          next_action?: string
          plant_id: string
          priority?: string
          raised_by?: string
          required_by?: string | null
          resolution?: string
          resolved_at?: string | null
          status?: string
          updated_at?: string
          verified_at?: string | null
          verifier_id?: string | null
        }
        Update: {
          acknowledged_at?: string | null
          affected?: NonNullable<Json>
          assigned_at?: string | null
          assigned_engineer_id?: string | null
          closed_at?: string | null
          created_at?: string
          description?: string
          expected_action?: string
          first_action_at?: string | null
          follow_up_date?: string | null
          id?: string
          issue_category?: string
          next_action?: string
          plant_id?: string
          priority?: string
          raised_by?: string
          required_by?: string | null
          resolution?: string
          resolved_at?: string | null
          status?: string
          updated_at?: string
          verified_at?: string | null
          verifier_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "technical_support_requests_assigned_engineer_id_fkey"
            columns: ["assigned_engineer_id"]
            isOneToOne: false
            referencedRelation: "execution_engineers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "technical_support_requests_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
        ]
      }
      tickets: {
        Row: {
          analysis: NonNullable<Json>
          area: string
          areas: string[]
          ask_for: string
          assigned_to: string
          closed_on: string | null
          created_at: string
          id: string
          machine: string
          machines: string[]
          observation: string
          plant_id: string
          priority: string
          published_on: string | null
          raised_at: string
          raised_by: string
          raised_on: string
          responded_on: string | null
          response: string | null
          status: string
          subject: string
          ticket_no: string
        }
        ComputedFields: never
        Insert: {
          analysis?: NonNullable<Json>
          area?: string
          areas?: string[]
          ask_for?: string
          assigned_to?: string
          closed_on?: string | null
          created_at?: string
          id: string
          machine?: string
          machines?: string[]
          observation?: string
          plant_id?: string
          priority?: string
          published_on?: string | null
          raised_at?: string
          raised_by?: string
          raised_on: string
          responded_on?: string | null
          response?: string | null
          status?: string
          subject?: string
          ticket_no?: string
        }
        Update: {
          analysis?: NonNullable<Json>
          area?: string
          areas?: string[]
          ask_for?: string
          assigned_to?: string
          closed_on?: string | null
          created_at?: string
          id?: string
          machine?: string
          machines?: string[]
          observation?: string
          plant_id?: string
          priority?: string
          published_on?: string | null
          raised_at?: string
          raised_by?: string
          raised_on?: string
          responded_on?: string | null
          response?: string | null
          status?: string
          subject?: string
          ticket_no?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      visits: {
        Row: {
          actions: NonNullable<Json>
          completed_date: string | null
          created_at: string
          created_by: string
          custom_every: number
          custom_unit: string
          customer_attendees: NonNullable<Json>
          discussion_points: string[]
          engineer_ids: string[]
          fm_attendees: NonNullable<Json>
          frequency: string
          id: string
          manager_only: boolean
          mom_no: string
          mom_required: boolean
          next_visit_date: string | null
          observations: string
          planned_date: string
          plant_id: string
          purpose: string
          sign_off_required: boolean
          status: string
          visit_type: string
        }
        ComputedFields: never
        Insert: {
          actions?: NonNullable<Json>
          completed_date?: string | null
          created_at?: string
          created_by?: string
          custom_every?: number
          custom_unit?: string
          customer_attendees?: NonNullable<Json>
          discussion_points?: string[]
          engineer_ids?: string[]
          fm_attendees?: NonNullable<Json>
          frequency?: string
          id?: string
          manager_only?: boolean
          mom_no?: string
          mom_required?: boolean
          next_visit_date?: string | null
          observations?: string
          planned_date: string
          plant_id: string
          purpose?: string
          sign_off_required?: boolean
          status?: string
          visit_type?: string
        }
        Update: {
          actions?: NonNullable<Json>
          completed_date?: string | null
          created_at?: string
          created_by?: string
          custom_every?: number
          custom_unit?: string
          customer_attendees?: NonNullable<Json>
          discussion_points?: string[]
          engineer_ids?: string[]
          fm_attendees?: NonNullable<Json>
          frequency?: string
          id?: string
          manager_only?: boolean
          mom_no?: string
          mom_required?: boolean
          next_visit_date?: string | null
          observations?: string
          planned_date?: string
          plant_id?: string
          purpose?: string
          sign_off_required?: boolean
          status?: string
          visit_type?: string
        }
        Relationships: []
      }
      workload_settings: {
        Row: {
          cs_high: number | null
          cs_over: number | null
          exec_high: number | null
          exec_over: number | null
          holiday_names: NonNullable<Json>
          holidays: string[]
          id: string
          non_working_days: number[]
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          cs_high?: number | null
          cs_over?: number | null
          exec_high?: number | null
          exec_over?: number | null
          holiday_names?: NonNullable<Json>
          holidays?: string[]
          id?: string
          non_working_days?: number[]
          updated_at?: string
          updated_by?: string
        }
        Update: {
          cs_high?: number | null
          cs_over?: number | null
          exec_high?: number | null
          exec_over?: number | null
          holiday_names?: NonNullable<Json>
          holidays?: string[]
          id?: string
          non_working_days?: number[]
          updated_at?: string
          updated_by?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      actor_name: { Args: Record<PropertyKey, never>; Returns: string }
      allocate_customers: {
        Args: {
          p_effective: string
          p_reason: string
          p_rows: Json
          p_transfer_followups?: boolean
          p_transfer_support?: boolean
        }
        Returns: number
      }
      assign_technical_support: {
        Args: { p_engineer?: string; p_id: string; p_reason: string }
        Returns: undefined
      }
      can_read_shared_communication: {
        Args: { p_id: string }
        Returns: boolean
      }
      can_read_support: { Args: { p_id: string }; Returns: boolean }
      complete_technical_followup: {
        Args: { p_id: string }
        Returns: undefined
      }
      customer_allocation_equipment: {
        Args: Record<PropertyKey, never>
        Returns: {
          gateways: number
          machines: number
          plant_id: string
          sensors: number
        }[]
      }
      exec_plant_open: { Args: { p_id: string }; Returns: boolean }
      execution_directory: {
        Args: Record<PropertyKey, never>
        Returns: {
          branch: string
          id: string
          name: string
          role: string
          status: string
        }[]
      }
      execution_field_summary: {
        Args: { p_from: string; p_to: string }
        Returns: {
          completed: number
          completed_jobs: number
          customer_calls: number
          engineer_id: string
          installations: number
          issues_resolved: number
          office_days: number
          overdue_jobs: number
          pending: number
          planned: number
          remote_days: number
          sensors_installed: number
          site_days: number
          travel_days: number
          upcoming_jobs: number
          working_days: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      import_technical: {
        Args: { p_by: string; p_plant: string; p_rows: Json }
        Returns: Json
      }
      in_ticket_thread: { Args: { p_thread: string }; Returns: boolean }
      is_approved: { Args: { _user_id: string }; Returns: boolean }
      is_exec_engineer_id: { Args: { _id: string }; Returns: boolean }
      is_my_plant: { Args: { p_id: string }; Returns: boolean }
      kam_directory: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          name: string
          status: string
        }[]
      }
      my_exec_ids: { Args: { _uid: string }; Returns: string[] }
      my_person_ids: { Args: { _uid: string }; Returns: string[] }
      owns_technical_plant: { Args: { p_id: string }; Returns: boolean }
      perm_level: {
        Args: { _action: string; _module: string; _uid: string }
        Returns: string
      }
      person_domain: { Args: { _id: string }; Returns: string }
      plant_billing_summary: {
        Args: Record<PropertyKey, never>
        Returns: {
          contact_email: string
          contact_name: string
          frequency: string
          model: string
          note: string
          plant_id: string
          po_ref: string
          report_required: boolean
          start_date: string
          status: string
          updated_at: string
          updated_by: string
        }[]
      }
      record_technical_communication: {
        Args: { p_data: Json }
        Returns: {
          action_required: boolean
          actions: NonNullable<Json>
          attachment_links: string
          comm_date: string
          comm_time: string
          comm_type: string
          contact_email: string
          contact_number: string
          contact_person: string
          created_at: string
          created_by: string
          customer_comments: string
          customer_commitment: string
          discussion_summary: string
          fm_representative: string
          fm_response: string
          follow_up_owner: string
          follow_up_status: string
          history: NonNullable<Json>
          id: string
          internal_note: string
          linked_reminder_id: string
          linked_task_id: string
          mode: string
          next_follow_up_date: string | null
          participants: string
          plant_id: string
          related_report_id: string
          related_ticket_id: string
          related_visit_id: string
          responsible_execution_id: string | null
          shared_technical: boolean
          subject: string
          successful_contact: boolean
          updated_at: string
          updated_by: string
        }
        SetofOptions: {
          from: "*"
          to: "customer_communications"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      review_user: {
        Args: { _approve: boolean; _user_id: string }
        Returns: undefined
      }
      support_action_once: {
        Args: {
          p_action?: string
          p_attachment?: string
          p_follow_up?: string
          p_id: string
          p_key: string
          p_next?: string
          p_remarks: string
          p_status: string
        }
        Returns: {
          acknowledged_at: string | null
          affected: NonNullable<Json>
          assigned_at: string | null
          assigned_engineer_id: string | null
          closed_at: string | null
          created_at: string
          description: string
          expected_action: string
          first_action_at: string | null
          follow_up_date: string | null
          id: string
          issue_category: string
          next_action: string
          plant_id: string
          priority: string
          raised_by: string
          required_by: string | null
          resolution: string
          resolved_at: string | null
          status: string
          updated_at: string
          verified_at: string | null
          verifier_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "technical_support_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      support_file_unused: { Args: { p_path: string }; Returns: boolean }
      support_manager: { Args: Record<PropertyKey, never>; Returns: boolean }
      support_notify: {
        Args: {
          p_extra?: string
          p_plant: string
          p_request: string
          p_title: string
        }
        Returns: undefined
      }
      support_permission: { Args: { p_action: string }; Returns: boolean }
      technical_customer_plants: {
        Args: Record<PropertyKey, never>
        Returns: {
          amc_end: string | null
          amc_start: string | null
          assets: number
          backup_from: string | null
          backup_to: string | null
          branch_id: string
          category: string
          contact: string
          contact_cycle_days: number | null
          contact_cycle_monthly: boolean
          contact_cycle_start: string | null
          contact_phone: string
          created_at: string
          customer: string
          demo_removed_date: string | null
          engineer_id: string
          execution_backup_id: string | null
          execution_spoc_id: string | null
          frequencies: string[]
          id: string
          lifecycle_history: NonNullable<Json>
          lifecycle_note: string
          location: string
          machines: number
          name: string
          node_x: number
          node6: number
          operational_status: string
          sales_engineer_id: string
          sales_followup_date: string | null
          vibassist: number
        }[]
        SetofOptions: {
          from: "*"
          to: "plants"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      technical_support_directory: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          name: string
          status: string
        }[]
      }
      update_technical_support: {
        Args: {
          p_action?: string
          p_attachment?: string
          p_follow_up?: string
          p_id: string
          p_next?: string
          p_remarks: string
          p_status: string
        }
        Returns: {
          acknowledged_at: string | null
          affected: NonNullable<Json>
          assigned_at: string | null
          assigned_engineer_id: string | null
          closed_at: string | null
          created_at: string
          description: string
          expected_action: string
          first_action_at: string | null
          follow_up_date: string | null
          id: string
          issue_category: string
          next_action: string
          plant_id: string
          priority: string
          raised_by: string
          required_by: string | null
          resolution: string
          resolved_at: string | null
          status: string
          updated_at: string
          verified_at: string | null
          verifier_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "technical_support_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      user_domain: { Args: { _uid: string }; Returns: string }
    }
    Enums: {
      app_role: "manager" | "engineer"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["manager", "engineer"],
    },
  },
} as const
