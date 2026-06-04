--
-- PostgreSQL database dump
--

\restrict fP1fa1UVQqTME9Ew5FaJtUAagdfB16wvvVkhJ4e1KbX8d5iUhpqbSIza0DsWBAq

-- Dumped from database version 17.9 (Homebrew)
-- Dumped by pg_dump version 17.9 (Homebrew)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: pg_database_owner
--

CREATE SCHEMA public;


ALTER SCHEMA public OWNER TO pg_database_owner;

--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: pg_database_owner
--

COMMENT ON SCHEMA public IS 'standard public schema';


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: app_user; Type: TABLE; Schema: public; Owner: penelope
--

CREATE TABLE public.app_user (
    id bigint NOT NULL,
    handle text NOT NULL,
    handle_key text GENERATED ALWAYS AS (lower(handle)) STORED,
    kind text DEFAULT 'human'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT app_user_kind_check CHECK ((kind = ANY (ARRAY['human'::text, 'agent'::text])))
);


ALTER TABLE public.app_user OWNER TO penelope;

--
-- Name: app_user_id_seq; Type: SEQUENCE; Schema: public; Owner: penelope
--

CREATE SEQUENCE public.app_user_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.app_user_id_seq OWNER TO penelope;

--
-- Name: app_user_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: penelope
--

ALTER SEQUENCE public.app_user_id_seq OWNED BY public.app_user.id;


--
-- Name: hit; Type: TABLE; Schema: public; Owner: penelope
--

CREATE TABLE public.hit (
    id bigint NOT NULL,
    slug text NOT NULL,
    content text NOT NULL,
    perceived_by text,
    perceived_at timestamp with time zone DEFAULT now() NOT NULL,
    confirms text
);


ALTER TABLE public.hit OWNER TO penelope;

--
-- Name: hit_id_seq; Type: SEQUENCE; Schema: public; Owner: penelope
--

CREATE SEQUENCE public.hit_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.hit_id_seq OWNER TO penelope;

--
-- Name: hit_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: penelope
--

ALTER SEQUENCE public.hit_id_seq OWNED BY public.hit.id;


--
-- Name: hits; Type: VIEW; Schema: public; Owner: penelope
--

CREATE VIEW public.hits AS
 SELECT slug,
    content,
    perceived_by,
    perceived_at,
    confirms
   FROM public.hit
  ORDER BY perceived_at DESC;


ALTER VIEW public.hits OWNER TO penelope;

--
-- Name: prehension; Type: TABLE; Schema: public; Owner: penelope
--

CREATE TABLE public.prehension (
    id bigint NOT NULL,
    subject text NOT NULL,
    predicate text NOT NULL,
    object text NOT NULL,
    note text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    dissolved_at timestamp with time zone,
    CONSTRAINT prehension_predicate_check CHECK ((predicate <> 'is'::text))
);


ALTER TABLE public.prehension OWNER TO penelope;

--
-- Name: live_prehension; Type: VIEW; Schema: public; Owner: penelope
--

CREATE VIEW public.live_prehension AS
 SELECT id,
    subject,
    predicate,
    object,
    note,
    created_at,
    dissolved_at
   FROM public.prehension
  WHERE (dissolved_at IS NULL);


ALTER VIEW public.live_prehension OWNER TO penelope;

--
-- Name: remainder; Type: TABLE; Schema: public; Owner: penelope
--

CREATE TABLE public.remainder (
    id bigint NOT NULL,
    slug text NOT NULL,
    content text NOT NULL,
    reported_by text,
    reported_at timestamp with time zone DEFAULT now() NOT NULL,
    resolved_into text,
    resolved_at timestamp with time zone,
    backlog text,
    surface_at timestamp with time zone,
    CONSTRAINT remainder_backlog_check CHECK ((backlog = ANY (ARRAY['younger'::text, 'elder'::text])))
);


ALTER TABLE public.remainder OWNER TO penelope;

--
-- Name: open_remainders; Type: VIEW; Schema: public; Owner: penelope
--

CREATE VIEW public.open_remainders AS
 SELECT slug,
    content,
    reported_by,
    reported_at
   FROM public.remainder
  WHERE (resolved_into IS NULL)
  ORDER BY reported_at;


ALTER VIEW public.open_remainders OWNER TO penelope;

--
-- Name: perishing; Type: TABLE; Schema: public; Owner: penelope
--

CREATE TABLE public.perishing (
    id bigint NOT NULL,
    commit_sha text NOT NULL,
    rotation_tag text,
    serves_slug text NOT NULL,
    superseded_slug text,
    remainder text,
    locus text,
    perished_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT perishing_locus_check CHECK ((locus = ANY (ARRAY['aim'::text, 'approach'::text])))
);


ALTER TABLE public.perishing OWNER TO penelope;

--
-- Name: perishing_id_seq; Type: SEQUENCE; Schema: public; Owner: penelope
--

CREATE SEQUENCE public.perishing_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.perishing_id_seq OWNER TO penelope;

--
-- Name: perishing_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: penelope
--

ALTER SEQUENCE public.perishing_id_seq OWNED BY public.perishing.id;


--
-- Name: proposition; Type: TABLE; Schema: public; Owner: penelope
--

CREATE TABLE public.proposition (
    id bigint NOT NULL,
    slug text NOT NULL,
    content text NOT NULL,
    kind text DEFAULT 'proposition'::text NOT NULL,
    phase text DEFAULT 'volatile'::text NOT NULL,
    confidence real DEFAULT 0.7 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    locked_by text,
    locked_at timestamp with time zone,
    locked_why text,
    is_current boolean,
    CONSTRAINT proposition_kind_check CHECK ((kind = ANY (ARRAY['sublime'::text, 'projection'::text, 'user-frame'::text, 'user-story'::text, 'version'::text, 'artifact'::text, 'proposition'::text, 'remainder'::text, 'sprint'::text, 'event-horizon'::text, 'prefigurement'::text, 'dread'::text]))),
    CONSTRAINT proposition_phase_check CHECK ((phase = ANY (ARRAY['volatile'::text, 'fluid'::text, 'salt'::text, 'locked'::text])))
);


ALTER TABLE public.proposition OWNER TO penelope;

--
-- Name: prehension_density; Type: VIEW; Schema: public; Owner: penelope
--

CREATE VIEW public.prehension_density AS
 SELECT p.slug,
    count(lp.id) AS density
   FROM (public.proposition p
     LEFT JOIN public.live_prehension lp ON ((lp.object = p.slug)))
  GROUP BY p.slug;


ALTER VIEW public.prehension_density OWNER TO penelope;

--
-- Name: prehension_id_seq; Type: SEQUENCE; Schema: public; Owner: penelope
--

CREATE SEQUENCE public.prehension_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.prehension_id_seq OWNER TO penelope;

--
-- Name: prehension_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: penelope
--

ALTER SEQUENCE public.prehension_id_seq OWNED BY public.prehension.id;


--
-- Name: proposition_id_seq; Type: SEQUENCE; Schema: public; Owner: penelope
--

CREATE SEQUENCE public.proposition_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.proposition_id_seq OWNER TO penelope;

--
-- Name: proposition_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: penelope
--

ALTER SEQUENCE public.proposition_id_seq OWNED BY public.proposition.id;


--
-- Name: remainder_id_seq; Type: SEQUENCE; Schema: public; Owner: penelope
--

CREATE SEQUENCE public.remainder_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.remainder_id_seq OWNER TO penelope;

--
-- Name: remainder_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: penelope
--

ALTER SEQUENCE public.remainder_id_seq OWNED BY public.remainder.id;


--
-- Name: superseded_salt; Type: VIEW; Schema: public; Owner: penelope
--

CREATE VIEW public.superseded_salt AS
 SELECT superseded_slug AS slug,
    commit_sha,
    remainder,
    locus,
    perished_at
   FROM public.perishing pr
  WHERE (superseded_slug IS NOT NULL);


ALTER VIEW public.superseded_salt OWNER TO penelope;

--
-- Name: surfaced_remainders; Type: VIEW; Schema: public; Owner: penelope
--

CREATE VIEW public.surfaced_remainders AS
 SELECT slug,
    content,
    reported_by,
    reported_at,
    backlog
   FROM public.remainder
  WHERE ((resolved_into IS NULL) AND ((backlog IS NULL) OR (backlog = 'younger'::text)))
  ORDER BY reported_at;


ALTER VIEW public.surfaced_remainders OWNER TO penelope;

--
-- Name: app_user id; Type: DEFAULT; Schema: public; Owner: penelope
--

ALTER TABLE ONLY public.app_user ALTER COLUMN id SET DEFAULT nextval('public.app_user_id_seq'::regclass);


--
-- Name: hit id; Type: DEFAULT; Schema: public; Owner: penelope
--

ALTER TABLE ONLY public.hit ALTER COLUMN id SET DEFAULT nextval('public.hit_id_seq'::regclass);


--
-- Name: perishing id; Type: DEFAULT; Schema: public; Owner: penelope
--

ALTER TABLE ONLY public.perishing ALTER COLUMN id SET DEFAULT nextval('public.perishing_id_seq'::regclass);


--
-- Name: prehension id; Type: DEFAULT; Schema: public; Owner: penelope
--

ALTER TABLE ONLY public.prehension ALTER COLUMN id SET DEFAULT nextval('public.prehension_id_seq'::regclass);


--
-- Name: proposition id; Type: DEFAULT; Schema: public; Owner: penelope
--

ALTER TABLE ONLY public.proposition ALTER COLUMN id SET DEFAULT nextval('public.proposition_id_seq'::regclass);


--
-- Name: remainder id; Type: DEFAULT; Schema: public; Owner: penelope
--

ALTER TABLE ONLY public.remainder ALTER COLUMN id SET DEFAULT nextval('public.remainder_id_seq'::regclass);


--
-- Name: app_user app_user_handle_key_key; Type: CONSTRAINT; Schema: public; Owner: penelope
--

ALTER TABLE ONLY public.app_user
    ADD CONSTRAINT app_user_handle_key_key UNIQUE (handle_key);


--
-- Name: app_user app_user_pkey; Type: CONSTRAINT; Schema: public; Owner: penelope
--

ALTER TABLE ONLY public.app_user
    ADD CONSTRAINT app_user_pkey PRIMARY KEY (id);


--
-- Name: hit hit_pkey; Type: CONSTRAINT; Schema: public; Owner: penelope
--

ALTER TABLE ONLY public.hit
    ADD CONSTRAINT hit_pkey PRIMARY KEY (id);


--
-- Name: hit hit_slug_key; Type: CONSTRAINT; Schema: public; Owner: penelope
--

ALTER TABLE ONLY public.hit
    ADD CONSTRAINT hit_slug_key UNIQUE (slug);


--
-- Name: perishing perishing_commit_sha_serves_slug_key; Type: CONSTRAINT; Schema: public; Owner: penelope
--

ALTER TABLE ONLY public.perishing
    ADD CONSTRAINT perishing_commit_sha_serves_slug_key UNIQUE (commit_sha, serves_slug);


--
-- Name: perishing perishing_pkey; Type: CONSTRAINT; Schema: public; Owner: penelope
--

ALTER TABLE ONLY public.perishing
    ADD CONSTRAINT perishing_pkey PRIMARY KEY (id);


--
-- Name: prehension prehension_pkey; Type: CONSTRAINT; Schema: public; Owner: penelope
--

ALTER TABLE ONLY public.prehension
    ADD CONSTRAINT prehension_pkey PRIMARY KEY (id);


--
-- Name: prehension prehension_subject_predicate_object_key; Type: CONSTRAINT; Schema: public; Owner: penelope
--

ALTER TABLE ONLY public.prehension
    ADD CONSTRAINT prehension_subject_predicate_object_key UNIQUE (subject, predicate, object);


--
-- Name: proposition proposition_pkey; Type: CONSTRAINT; Schema: public; Owner: penelope
--

ALTER TABLE ONLY public.proposition
    ADD CONSTRAINT proposition_pkey PRIMARY KEY (id);


--
-- Name: proposition proposition_slug_key; Type: CONSTRAINT; Schema: public; Owner: penelope
--

ALTER TABLE ONLY public.proposition
    ADD CONSTRAINT proposition_slug_key UNIQUE (slug);


--
-- Name: remainder remainder_pkey; Type: CONSTRAINT; Schema: public; Owner: penelope
--

ALTER TABLE ONLY public.remainder
    ADD CONSTRAINT remainder_pkey PRIMARY KEY (id);


--
-- Name: remainder remainder_slug_key; Type: CONSTRAINT; Schema: public; Owner: penelope
--

ALTER TABLE ONLY public.remainder
    ADD CONSTRAINT remainder_slug_key UNIQUE (slug);


--
-- Name: idx_hit_confirms; Type: INDEX; Schema: public; Owner: penelope
--

CREATE INDEX idx_hit_confirms ON public.hit USING btree (confirms);


--
-- Name: idx_perishing_serves; Type: INDEX; Schema: public; Owner: penelope
--

CREATE INDEX idx_perishing_serves ON public.perishing USING btree (serves_slug);


--
-- Name: idx_perishing_superseded; Type: INDEX; Schema: public; Owner: penelope
--

CREATE INDEX idx_perishing_superseded ON public.perishing USING btree (superseded_slug);


--
-- Name: idx_prehension_object; Type: INDEX; Schema: public; Owner: penelope
--

CREATE INDEX idx_prehension_object ON public.prehension USING btree (object) WHERE (dissolved_at IS NULL);


--
-- Name: idx_prehension_subject; Type: INDEX; Schema: public; Owner: penelope
--

CREATE INDEX idx_prehension_subject ON public.prehension USING btree (subject) WHERE (dissolved_at IS NULL);


--
-- Name: idx_remainder_elder; Type: INDEX; Schema: public; Owner: penelope
--

CREATE INDEX idx_remainder_elder ON public.remainder USING btree (surface_at) WHERE ((backlog = 'elder'::text) AND (resolved_into IS NULL));


--
-- Name: idx_remainder_open; Type: INDEX; Schema: public; Owner: penelope
--

CREATE INDEX idx_remainder_open ON public.remainder USING btree (reported_at) WHERE (resolved_into IS NULL);


--
-- Name: uq_one_current_sprint; Type: INDEX; Schema: public; Owner: penelope
--

CREATE UNIQUE INDEX uq_one_current_sprint ON public.proposition USING btree (is_current) WHERE (is_current = true);


--
-- Name: hit hit_confirms_fkey; Type: FK CONSTRAINT; Schema: public; Owner: penelope
--

ALTER TABLE ONLY public.hit
    ADD CONSTRAINT hit_confirms_fkey FOREIGN KEY (confirms) REFERENCES public.proposition(slug);


--
-- Name: perishing perishing_serves_slug_fkey; Type: FK CONSTRAINT; Schema: public; Owner: penelope
--

ALTER TABLE ONLY public.perishing
    ADD CONSTRAINT perishing_serves_slug_fkey FOREIGN KEY (serves_slug) REFERENCES public.proposition(slug);


--
-- Name: perishing perishing_superseded_slug_fkey; Type: FK CONSTRAINT; Schema: public; Owner: penelope
--

ALTER TABLE ONLY public.perishing
    ADD CONSTRAINT perishing_superseded_slug_fkey FOREIGN KEY (superseded_slug) REFERENCES public.proposition(slug);


--
-- Name: prehension prehension_object_fkey; Type: FK CONSTRAINT; Schema: public; Owner: penelope
--

ALTER TABLE ONLY public.prehension
    ADD CONSTRAINT prehension_object_fkey FOREIGN KEY (object) REFERENCES public.proposition(slug) ON DELETE CASCADE;


--
-- Name: prehension prehension_subject_fkey; Type: FK CONSTRAINT; Schema: public; Owner: penelope
--

ALTER TABLE ONLY public.prehension
    ADD CONSTRAINT prehension_subject_fkey FOREIGN KEY (subject) REFERENCES public.proposition(slug) ON DELETE CASCADE;


--
-- Name: remainder remainder_resolved_into_fkey; Type: FK CONSTRAINT; Schema: public; Owner: penelope
--

ALTER TABLE ONLY public.remainder
    ADD CONSTRAINT remainder_resolved_into_fkey FOREIGN KEY (resolved_into) REFERENCES public.proposition(slug);


--
-- PostgreSQL database dump complete
--

\unrestrict fP1fa1UVQqTME9Ew5FaJtUAagdfB16wvvVkhJ4e1KbX8d5iUhpqbSIza0DsWBAq

