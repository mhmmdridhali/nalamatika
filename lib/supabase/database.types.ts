export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '17.1';
  };
  public: {
    Tables: {
      activities: {
        Row: {
          content_json: Json | null;
          content_schema_version: number;
          created_at: string;
          created_by: string | null;
          est_minutes: number;
          id: string;
          kind: Database['public']['Enums']['activity_kind'];
          legacy_ref: string | null;
          level: Database['public']['Enums']['mastery_level'] | null;
          sort_order: number;
          status: Database['public']['Enums']['content_status'];
          subunit_code: string | null;
          title: string;
          unit_id: string;
          updated_at: string;
          verified_at: string | null;
          verified_by: string | null;
          video_url: string | null;
          widget_key: string | null;
        };
        Insert: {
          content_json?: Json | null;
          content_schema_version?: number;
          created_at?: string;
          created_by?: string | null;
          est_minutes?: number;
          id?: string;
          kind: Database['public']['Enums']['activity_kind'];
          legacy_ref?: string | null;
          level?: Database['public']['Enums']['mastery_level'] | null;
          sort_order?: number;
          status?: Database['public']['Enums']['content_status'];
          subunit_code?: string | null;
          title: string;
          unit_id: string;
          updated_at?: string;
          verified_at?: string | null;
          verified_by?: string | null;
          video_url?: string | null;
          widget_key?: string | null;
        };
        Update: {
          content_json?: Json | null;
          content_schema_version?: number;
          created_at?: string;
          created_by?: string | null;
          est_minutes?: number;
          id?: string;
          kind?: Database['public']['Enums']['activity_kind'];
          legacy_ref?: string | null;
          level?: Database['public']['Enums']['mastery_level'] | null;
          sort_order?: number;
          status?: Database['public']['Enums']['content_status'];
          subunit_code?: string | null;
          title?: string;
          unit_id?: string;
          updated_at?: string;
          verified_at?: string | null;
          verified_by?: string | null;
          video_url?: string | null;
          widget_key?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'activities_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'activities_unit_id_fkey';
            columns: ['unit_id'];
            isOneToOne: false;
            referencedRelation: 'units';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'activities_verified_by_fkey';
            columns: ['verified_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      activity_progress: {
        Row: {
          activity_id: string;
          completed_at: string;
          created_at: string;
          status: Database['public']['Enums']['activity_progress_status'];
          student_id: string;
        };
        Insert: {
          activity_id: string;
          completed_at?: string;
          created_at?: string;
          status?: Database['public']['Enums']['activity_progress_status'];
          student_id: string;
        };
        Update: {
          activity_id?: string;
          completed_at?: string;
          created_at?: string;
          status?: Database['public']['Enums']['activity_progress_status'];
          student_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'activity_progress_activity_id_fkey';
            columns: ['activity_id'];
            isOneToOne: false;
            referencedRelation: 'activities';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'activity_progress_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      app_settings: {
        Row: {
          created_at: string;
          key: string;
          updated_at: string;
          value: Json;
        };
        Insert: {
          created_at?: string;
          key: string;
          updated_at?: string;
          value: Json;
        };
        Update: {
          created_at?: string;
          key?: string;
          updated_at?: string;
          value?: Json;
        };
        Relationships: [];
      };
      attempt_answers: {
        Row: {
          answered_at: string;
          attempt_id: string;
          created_at: string;
          error_type: Database['public']['Enums']['error_type'] | null;
          id: string;
          is_correct: boolean | null;
          points_awarded: number;
          question_id: string;
          response: Json;
          review_comment: string | null;
          review_score: number | null;
          review_status: Database['public']['Enums']['review_status'];
          reviewer_id: string | null;
          updated_at: string;
        };
        Insert: {
          answered_at?: string;
          attempt_id: string;
          created_at?: string;
          error_type?: Database['public']['Enums']['error_type'] | null;
          id?: string;
          is_correct?: boolean | null;
          points_awarded?: number;
          question_id: string;
          response: Json;
          review_comment?: string | null;
          review_score?: number | null;
          review_status?: Database['public']['Enums']['review_status'];
          reviewer_id?: string | null;
          updated_at?: string;
        };
        Update: {
          answered_at?: string;
          attempt_id?: string;
          created_at?: string;
          error_type?: Database['public']['Enums']['error_type'] | null;
          id?: string;
          is_correct?: boolean | null;
          points_awarded?: number;
          question_id?: string;
          response?: Json;
          review_comment?: string | null;
          review_score?: number | null;
          review_status?: Database['public']['Enums']['review_status'];
          reviewer_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'attempt_answers_attempt_id_fkey';
            columns: ['attempt_id'];
            isOneToOne: false;
            referencedRelation: 'attempts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'attempt_answers_question_id_fkey';
            columns: ['question_id'];
            isOneToOne: false;
            referencedRelation: 'questions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'attempt_answers_reviewer_id_fkey';
            columns: ['reviewer_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      attempt_questions: {
        Row: {
          attempt_id: string;
          created_at: string;
          option_order: Json | null;
          position: number;
          question_id: string;
        };
        Insert: {
          attempt_id: string;
          created_at?: string;
          option_order?: Json | null;
          position: number;
          question_id: string;
        };
        Update: {
          attempt_id?: string;
          created_at?: string;
          option_order?: Json | null;
          position?: number;
          question_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'attempt_questions_attempt_id_fkey';
            columns: ['attempt_id'];
            isOneToOne: false;
            referencedRelation: 'attempts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'attempt_questions_question_id_fkey';
            columns: ['question_id'];
            isOneToOne: false;
            referencedRelation: 'questions';
            referencedColumns: ['id'];
          },
        ];
      };
      attempts: {
        Row: {
          activity_id: string;
          created_at: string;
          feedback_mode: Database['public']['Enums']['feedback_mode'];
          finished_at: string | null;
          id: string;
          level: Database['public']['Enums']['mastery_level'];
          max_points: number;
          score_pct: number;
          score_points: number;
          started_at: string;
          status: Database['public']['Enums']['attempt_status'];
          student_id: string;
          unit_id: string;
          updated_at: string;
        };
        Insert: {
          activity_id: string;
          created_at?: string;
          feedback_mode?: Database['public']['Enums']['feedback_mode'];
          finished_at?: string | null;
          id?: string;
          level: Database['public']['Enums']['mastery_level'];
          max_points?: number;
          score_pct?: number;
          score_points?: number;
          started_at?: string;
          status?: Database['public']['Enums']['attempt_status'];
          student_id: string;
          unit_id: string;
          updated_at?: string;
        };
        Update: {
          activity_id?: string;
          created_at?: string;
          feedback_mode?: Database['public']['Enums']['feedback_mode'];
          finished_at?: string | null;
          id?: string;
          level?: Database['public']['Enums']['mastery_level'];
          max_points?: number;
          score_pct?: number;
          score_points?: number;
          started_at?: string;
          status?: Database['public']['Enums']['attempt_status'];
          student_id?: string;
          unit_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'attempts_activity_id_fkey';
            columns: ['activity_id'];
            isOneToOne: false;
            referencedRelation: 'activities';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'attempts_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'attempts_unit_id_fkey';
            columns: ['unit_id'];
            isOneToOne: false;
            referencedRelation: 'units';
            referencedColumns: ['id'];
          },
        ];
      };
      audit_log: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          entity: string;
          entity_id: string | null;
          id: string;
          meta: Json;
        };
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          entity: string;
          entity_id?: string | null;
          id?: string;
          meta?: Json;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          entity?: string;
          entity_id?: string | null;
          id?: string;
          meta?: Json;
        };
        Relationships: [
          {
            foreignKeyName: 'audit_log_actor_id_fkey';
            columns: ['actor_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      code_attempts: {
        Row: {
          created_at: string;
          id: string;
          ip_hash: string;
          success: boolean;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          ip_hash: string;
          success?: boolean;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          ip_hash?: string;
          success?: boolean;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'code_attempts_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      heartbeat: {
        Row: {
          beat_at: string;
          created_at: string;
          id: number;
        };
        Insert: {
          beat_at?: string;
          created_at?: string;
          id?: number;
        };
        Update: {
          beat_at?: string;
          created_at?: string;
          id?: number;
        };
        Relationships: [];
      };
      import_jobs: {
        Row: {
          created_at: string;
          created_by: string;
          errors: Json;
          id: string;
          source: Database['public']['Enums']['import_source'];
          status: Database['public']['Enums']['import_job_status'];
          summary: Json;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          created_by: string;
          errors?: Json;
          id?: string;
          source: Database['public']['Enums']['import_source'];
          status: Database['public']['Enums']['import_job_status'];
          summary?: Json;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string;
          errors?: Json;
          id?: string;
          source?: Database['public']['Enums']['import_source'];
          status?: Database['public']['Enums']['import_job_status'];
          summary?: Json;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'import_jobs_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      level_unlocks: {
        Row: {
          created_at: string;
          id: string;
          level: Database['public']['Enums']['mastery_level'];
          student_id: string;
          unit_id: string;
          unlocked_by: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          level: Database['public']['Enums']['mastery_level'];
          student_id: string;
          unit_id: string;
          unlocked_by: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          level?: Database['public']['Enums']['mastery_level'];
          student_id?: string;
          unit_id?: string;
          unlocked_by?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'level_unlocks_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'level_unlocks_unit_id_fkey';
            columns: ['unit_id'];
            isOneToOne: false;
            referencedRelation: 'units';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'level_unlocks_unlocked_by_fkey';
            columns: ['unlocked_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      media_assets: {
        Row: {
          alt_text: string;
          bucket: string;
          created_at: string;
          id: string;
          mime: string;
          path: string;
          provider: string;
          size_bytes: number;
          uploaded_by: string | null;
        };
        Insert: {
          alt_text?: string;
          bucket: string;
          created_at?: string;
          id?: string;
          mime: string;
          path: string;
          provider?: string;
          size_bytes: number;
          uploaded_by?: string | null;
        };
        Update: {
          alt_text?: string;
          bucket?: string;
          created_at?: string;
          id?: string;
          mime?: string;
          path?: string;
          provider?: string;
          size_bytes?: number;
          uploaded_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'media_assets_uploaded_by_fkey';
            columns: ['uploaded_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          email: string;
          full_name: string;
          id: string;
          is_active: boolean;
          role: Database['public']['Enums']['user_role'];
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          email: string;
          full_name?: string;
          id: string;
          is_active?: boolean;
          role?: Database['public']['Enums']['user_role'];
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          email?: string;
          full_name?: string;
          id?: string;
          is_active?: boolean;
          role?: Database['public']['Enums']['user_role'];
          updated_at?: string;
        };
        Relationships: [];
      };
      question_keys: {
        Row: {
          answer_spec: Json | null;
          correct_option_ids: string[] | null;
          created_at: string;
          explanation_json: Json | null;
          hint_json: Json | null;
          option_meta: Json | null;
          question_id: string;
          rubric_json: Json | null;
          updated_at: string;
        };
        Insert: {
          answer_spec?: Json | null;
          correct_option_ids?: string[] | null;
          created_at?: string;
          explanation_json?: Json | null;
          hint_json?: Json | null;
          option_meta?: Json | null;
          question_id: string;
          rubric_json?: Json | null;
          updated_at?: string;
        };
        Update: {
          answer_spec?: Json | null;
          correct_option_ids?: string[] | null;
          created_at?: string;
          explanation_json?: Json | null;
          hint_json?: Json | null;
          option_meta?: Json | null;
          question_id?: string;
          rubric_json?: Json | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'question_keys_question_id_fkey';
            columns: ['question_id'];
            isOneToOne: true;
            referencedRelation: 'questions';
            referencedColumns: ['id'];
          },
        ];
      };
      question_options: {
        Row: {
          content_json: Json;
          created_at: string;
          id: string;
          question_id: string;
          sort_order: number;
          updated_at: string;
        };
        Insert: {
          content_json: Json;
          created_at?: string;
          id?: string;
          question_id: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          content_json?: Json;
          created_at?: string;
          id?: string;
          question_id?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'question_options_question_id_fkey';
            columns: ['question_id'];
            isOneToOne: false;
            referencedRelation: 'questions';
            referencedColumns: ['id'];
          },
        ];
      };
      questions: {
        Row: {
          activity_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          legacy_ref: string | null;
          level: Database['public']['Enums']['mastery_level'];
          max_points: number;
          partial_credit: boolean;
          shuffle_options: boolean;
          sort_order: number;
          status: Database['public']['Enums']['content_status'];
          stem_json: Json;
          tags: string[];
          type: Database['public']['Enums']['question_type'];
          unit_id: string;
          updated_at: string;
          verified_at: string | null;
          verified_by: string | null;
        };
        Insert: {
          activity_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          legacy_ref?: string | null;
          level: Database['public']['Enums']['mastery_level'];
          max_points?: number;
          partial_credit?: boolean;
          shuffle_options?: boolean;
          sort_order?: number;
          status?: Database['public']['Enums']['content_status'];
          stem_json: Json;
          tags?: string[];
          type: Database['public']['Enums']['question_type'];
          unit_id: string;
          updated_at?: string;
          verified_at?: string | null;
          verified_by?: string | null;
        };
        Update: {
          activity_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          legacy_ref?: string | null;
          level?: Database['public']['Enums']['mastery_level'];
          max_points?: number;
          partial_credit?: boolean;
          shuffle_options?: boolean;
          sort_order?: number;
          status?: Database['public']['Enums']['content_status'];
          stem_json?: Json;
          tags?: string[];
          type?: Database['public']['Enums']['question_type'];
          unit_id?: string;
          updated_at?: string;
          verified_at?: string | null;
          verified_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'questions_activity_id_fkey';
            columns: ['activity_id'];
            isOneToOne: false;
            referencedRelation: 'activities';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'questions_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'questions_unit_id_fkey';
            columns: ['unit_id'];
            isOneToOne: false;
            referencedRelation: 'units';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'questions_verified_by_fkey';
            columns: ['verified_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      recommendations: {
        Row: {
          created_at: string;
          done_at: string | null;
          id: string;
          level: Database['public']['Enums']['mastery_level'] | null;
          note: string;
          student_id: string;
          teacher_id: string;
          unit_id: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          done_at?: string | null;
          id?: string;
          level?: Database['public']['Enums']['mastery_level'] | null;
          note?: string;
          student_id: string;
          teacher_id: string;
          unit_id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          done_at?: string | null;
          id?: string;
          level?: Database['public']['Enums']['mastery_level'] | null;
          note?: string;
          student_id?: string;
          teacher_id?: string;
          unit_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'recommendations_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'recommendations_teacher_id_fkey';
            columns: ['teacher_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'recommendations_unit_id_fkey';
            columns: ['unit_id'];
            isOneToOne: false;
            referencedRelation: 'units';
            referencedColumns: ['id'];
          },
        ];
      };
      remediation_answers: {
        Row: {
          answered_at: string;
          created_at: string;
          error_type: Database['public']['Enums']['error_type'] | null;
          id: string;
          is_correct: boolean;
          points_awarded: number;
          question_id: string;
          response: Json;
          session_id: string;
          student_id: string;
          updated_at: string;
        };
        Insert: {
          answered_at?: string;
          created_at?: string;
          error_type?: Database['public']['Enums']['error_type'] | null;
          id?: string;
          is_correct: boolean;
          points_awarded?: number;
          question_id: string;
          response: Json;
          session_id: string;
          student_id: string;
          updated_at?: string;
        };
        Update: {
          answered_at?: string;
          created_at?: string;
          error_type?: Database['public']['Enums']['error_type'] | null;
          id?: string;
          is_correct?: boolean;
          points_awarded?: number;
          question_id?: string;
          response?: Json;
          session_id?: string;
          student_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'remediation_answers_question_id_fkey';
            columns: ['question_id'];
            isOneToOne: false;
            referencedRelation: 'questions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'remediation_answers_session_id_fkey';
            columns: ['session_id'];
            isOneToOne: false;
            referencedRelation: 'remediation_sessions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'remediation_answers_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      remediation_sessions: {
        Row: {
          created_at: string;
          finished_at: string | null;
          id: string;
          question_items: Json;
          resolved_count: number;
          started_at: string;
          status: Database['public']['Enums']['attempt_status'];
          student_id: string;
          total_questions: number;
          unit_id: string | null;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          finished_at?: string | null;
          id?: string;
          question_items?: Json;
          resolved_count?: number;
          started_at?: string;
          status?: Database['public']['Enums']['attempt_status'];
          student_id: string;
          total_questions?: number;
          unit_id?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          finished_at?: string | null;
          id?: string;
          question_items?: Json;
          resolved_count?: number;
          started_at?: string;
          status?: Database['public']['Enums']['attempt_status'];
          student_id?: string;
          total_questions?: number;
          unit_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'remediation_sessions_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'remediation_sessions_unit_id_fkey';
            columns: ['unit_id'];
            isOneToOne: false;
            referencedRelation: 'units';
            referencedColumns: ['id'];
          },
        ];
      };
      report_comments: {
        Row: {
          body: string;
          created_at: string;
          id: string;
          period_end: string;
          period_start: string;
          student_id: string;
          teacher_id: string;
          updated_at: string;
        };
        Insert: {
          body: string;
          created_at?: string;
          id?: string;
          period_end: string;
          period_start: string;
          student_id: string;
          teacher_id: string;
          updated_at?: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          id?: string;
          period_end?: string;
          period_start?: string;
          student_id?: string;
          teacher_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'report_comments_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'report_comments_teacher_id_fkey';
            columns: ['teacher_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      report_exports: {
        Row: {
          created_at: string;
          generated_at: string;
          id: string;
          period_end: string;
          period_start: string;
          student_id: string;
          teacher_id: string;
        };
        Insert: {
          created_at?: string;
          generated_at?: string;
          id?: string;
          period_end: string;
          period_start: string;
          student_id: string;
          teacher_id: string;
        };
        Update: {
          created_at?: string;
          generated_at?: string;
          id?: string;
          period_end?: string;
          period_start?: string;
          student_id?: string;
          teacher_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'report_exports_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'report_exports_teacher_id_fkey';
            columns: ['teacher_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      study_days: {
        Row: {
          activities_completed: number;
          created_at: string;
          day: string;
          student_id: string;
          updated_at: string;
        };
        Insert: {
          activities_completed?: number;
          created_at?: string;
          day: string;
          student_id: string;
          updated_at?: string;
        };
        Update: {
          activities_completed?: number;
          created_at?: string;
          day?: string;
          student_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'study_days_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      teacher_notes: {
        Row: {
          body: string;
          created_at: string;
          id: string;
          student_id: string;
          teacher_id: string;
          updated_at: string;
        };
        Insert: {
          body: string;
          created_at?: string;
          id?: string;
          student_id: string;
          teacher_id: string;
          updated_at?: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          id?: string;
          student_id?: string;
          teacher_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'teacher_notes_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'teacher_notes_teacher_id_fkey';
            columns: ['teacher_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      teacher_settings: {
        Row: {
          can_edit_content: boolean;
          code_rotated_at: string | null;
          created_at: string;
          invite_code: string;
          invite_enabled: boolean;
          teacher_id: string;
          updated_at: string;
        };
        Insert: {
          can_edit_content?: boolean;
          code_rotated_at?: string | null;
          created_at?: string;
          invite_code: string;
          invite_enabled?: boolean;
          teacher_id: string;
          updated_at?: string;
        };
        Update: {
          can_edit_content?: boolean;
          code_rotated_at?: string | null;
          created_at?: string;
          invite_code?: string;
          invite_enabled?: boolean;
          teacher_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'teacher_settings_teacher_id_fkey';
            columns: ['teacher_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      teacher_students: {
        Row: {
          created_at: string;
          id: string;
          joined_at: string;
          removed_at: string | null;
          status: Database['public']['Enums']['teacher_student_status'];
          student_id: string;
          teacher_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          joined_at?: string;
          removed_at?: string | null;
          status?: Database['public']['Enums']['teacher_student_status'];
          student_id: string;
          teacher_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          joined_at?: string;
          removed_at?: string | null;
          status?: Database['public']['Enums']['teacher_student_status'];
          student_id?: string;
          teacher_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'teacher_students_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'teacher_students_teacher_id_fkey';
            columns: ['teacher_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      unit_level_progress: {
        Row: {
          achieved_at: string | null;
          attempts_count: number;
          best_score_pct: number;
          created_at: string;
          last_score_pct: number;
          level: Database['public']['Enums']['mastery_level'];
          status: Database['public']['Enums']['unit_level_status'];
          student_id: string;
          unit_id: string;
          updated_at: string;
        };
        Insert: {
          achieved_at?: string | null;
          attempts_count?: number;
          best_score_pct?: number;
          created_at?: string;
          last_score_pct?: number;
          level: Database['public']['Enums']['mastery_level'];
          status?: Database['public']['Enums']['unit_level_status'];
          student_id: string;
          unit_id: string;
          updated_at?: string;
        };
        Update: {
          achieved_at?: string | null;
          attempts_count?: number;
          best_score_pct?: number;
          created_at?: string;
          last_score_pct?: number;
          level?: Database['public']['Enums']['mastery_level'];
          status?: Database['public']['Enums']['unit_level_status'];
          student_id?: string;
          unit_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'unit_level_progress_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'unit_level_progress_unit_id_fkey';
            columns: ['unit_id'];
            isOneToOne: false;
            referencedRelation: 'units';
            referencedColumns: ['id'];
          },
        ];
      };
      unit_prerequisites: {
        Row: {
          created_at: string;
          requires_unit_id: string;
          unit_id: string;
        };
        Insert: {
          created_at?: string;
          requires_unit_id: string;
          unit_id: string;
        };
        Update: {
          created_at?: string;
          requires_unit_id?: string;
          unit_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'unit_prerequisites_requires_unit_id_fkey';
            columns: ['requires_unit_id'];
            isOneToOne: false;
            referencedRelation: 'units';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'unit_prerequisites_unit_id_fkey';
            columns: ['unit_id'];
            isOneToOne: false;
            referencedRelation: 'units';
            referencedColumns: ['id'];
          },
        ];
      };
      units: {
        Row: {
          code: string;
          created_at: string;
          created_by: string | null;
          est_minutes: number;
          grade: number;
          id: string;
          is_public: boolean;
          learning_objectives: Json;
          legacy_ref: string | null;
          published_at: string | null;
          sort_order: number;
          status: Database['public']['Enums']['content_status'];
          summary: string;
          title: string;
          track: Database['public']['Enums']['learning_track'];
          updated_at: string;
          verified_at: string | null;
          verified_by: string | null;
          visibility: string;
          year_label: number | null;
        };
        Insert: {
          code: string;
          created_at?: string;
          created_by?: string | null;
          est_minutes?: number;
          grade: number;
          id?: string;
          is_public?: boolean;
          learning_objectives?: Json;
          legacy_ref?: string | null;
          published_at?: string | null;
          sort_order?: number;
          status?: Database['public']['Enums']['content_status'];
          summary?: string;
          title: string;
          track?: Database['public']['Enums']['learning_track'];
          updated_at?: string;
          verified_at?: string | null;
          verified_by?: string | null;
          visibility?: string;
          year_label?: number | null;
        };
        Update: {
          code?: string;
          created_at?: string;
          created_by?: string | null;
          est_minutes?: number;
          grade?: number;
          id?: string;
          is_public?: boolean;
          learning_objectives?: Json;
          legacy_ref?: string | null;
          published_at?: string | null;
          sort_order?: number;
          status?: Database['public']['Enums']['content_status'];
          summary?: string;
          title?: string;
          track?: Database['public']['Enums']['learning_track'];
          updated_at?: string;
          verified_at?: string | null;
          verified_by?: string | null;
          visibility?: string;
          year_label?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'units_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'units_verified_by_fkey';
            columns: ['verified_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      xp_events: {
        Row: {
          amount: number;
          created_at: string;
          id: string;
          kind: Database['public']['Enums']['xp_event_kind'];
          ref_id: string;
          ref_type: string;
          student_id: string;
        };
        Insert: {
          amount: number;
          created_at?: string;
          id?: string;
          kind: Database['public']['Enums']['xp_event_kind'];
          ref_id: string;
          ref_type: string;
          student_id: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          id?: string;
          kind?: Database['public']['Enums']['xp_event_kind'];
          ref_id?: string;
          ref_type?: string;
          student_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'xp_events_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      commit_content_import: {
        Args: {
          p_actor_id: string;
          p_payload: Json;
          p_source: Database['public']['Enums']['import_source'];
        };
        Returns: Json;
      };
    };
    Enums: {
      activity_kind: 'MAT' | 'EX' | 'VID' | 'QUIZ' | 'REF';
      activity_progress_status: 'completed';
      attempt_status: 'in_progress' | 'finished' | 'abandoned';
      content_status: 'draft' | 'verified' | 'published';
      error_type: 'concept' | 'procedure' | 'calculation' | 'interpretation' | 'strategy';
      feedback_mode: 'immediate' | 'deferred';
      import_job_status: 'validated' | 'committed' | 'failed';
      import_source: 'text' | 'csv' | 'xlsx';
      learning_track: 'REG' | 'LANJUT' | 'TKA' | 'UTBK';
      mastery_level: 'FND' | 'APP' | 'ADV' | 'MST';
      question_type: 'mcq' | 'mcq_complex' | 'short_answer' | 'essay';
      review_status: 'na' | 'pending' | 'reviewed';
      teacher_student_status: 'active' | 'removed';
      unit_level_status: 'not_started' | 'in_progress' | 'achieved';
      user_role: 'pending' | 'student' | 'teacher' | 'superadmin';
      xp_event_kind:
        'correct_answer' | 'material_completed' | 'session_completed' | 'level_achieved';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      activity_kind: ['MAT', 'EX', 'VID', 'QUIZ', 'REF'],
      activity_progress_status: ['completed'],
      attempt_status: ['in_progress', 'finished', 'abandoned'],
      content_status: ['draft', 'verified', 'published'],
      error_type: ['concept', 'procedure', 'calculation', 'interpretation', 'strategy'],
      feedback_mode: ['immediate', 'deferred'],
      import_job_status: ['validated', 'committed', 'failed'],
      import_source: ['text', 'csv', 'xlsx'],
      learning_track: ['REG', 'LANJUT', 'TKA', 'UTBK'],
      mastery_level: ['FND', 'APP', 'ADV', 'MST'],
      question_type: ['mcq', 'mcq_complex', 'short_answer', 'essay'],
      review_status: ['na', 'pending', 'reviewed'],
      teacher_student_status: ['active', 'removed'],
      unit_level_status: ['not_started', 'in_progress', 'achieved'],
      user_role: ['pending', 'student', 'teacher', 'superadmin'],
      xp_event_kind: [
        'correct_answer',
        'material_completed',
        'session_completed',
        'level_achieved',
      ],
    },
  },
} as const;
