-- DevDB: estructura original y migración 3FN, sin las filas del respaldo.
-- Ejecutar en una base vacía. PostgreSQL 16+.
--
-- PostgreSQL database dump
--



-- Dumped from database version 16.15 (df8277c)
-- Dumped by pg_dump version 18.6

SET statement_timeout = 0;

SET lock_timeout = 0;

SET idle_in_transaction_session_timeout = 0;


SET client_encoding = 'UTF8';

SET standard_conforming_strings = on;

SELECT pg_catalog.set_config('search_path', '', false);

SET check_function_bodies = false;

SET xmloption = content;

SET client_min_messages = warning;

SET row_security = off;


SET default_tablespace = '';


SET default_table_access_method = heap;


--
-- Name: access_tokens; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.access_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    repository_id integer,
    created_by integer,
    token_hash character varying(255) NOT NULL,
    permissions text[] DEFAULT ARRAY['view'::text],
    max_uses integer,
    uses_count integer DEFAULT 0,
    expires_at timestamp without time zone,
    is_revoked boolean DEFAULT false,
    created_at timestamp without time zone DEFAULT now(),
    last_used_at timestamp without time zone
);





--
-- Name: activity_log; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.activity_log (
    id bigint NOT NULL,
    user_id integer,
    repository_id integer,
    file_id integer,
    issue_id integer,
    action character varying(50) NOT NULL,
    action_type character varying(20),
    details jsonb,
    ip_address inet,
    user_agent text,
    created_at timestamp without time zone DEFAULT now(),
    CONSTRAINT activity_log_action_type_check CHECK (((action_type)::text = ANY ((ARRAY['create'::character varying, 'update'::character varying, 'delete'::character varying, 'view'::character varying, 'download'::character varying, 'star'::character varying, 'fork'::character varying, 'comment'::character varying])::text[])))
);





--
-- Name: activity_log_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.activity_log_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;





--
-- Name: activity_log_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.activity_log_id_seq OWNED BY public.activity_log.id;



--
-- Name: collaborators; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.collaborators (
    id integer NOT NULL,
    repository_id integer,
    user_id integer,
    role character varying(20) NOT NULL,
    permissions text[] DEFAULT ARRAY['view'::text],
    invited_by integer,
    invited_at timestamp without time zone DEFAULT now(),
    accepted_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now(),
    CONSTRAINT collaborators_role_check CHECK (((role)::text = ANY ((ARRAY['owner'::character varying, 'maintainer'::character varying, 'writer'::character varying, 'reader'::character varying, 'tester'::character varying])::text[])))
);





--
-- Name: collaborators_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.collaborators_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;





--
-- Name: collaborators_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.collaborators_id_seq OWNED BY public.collaborators.id;



--
-- Name: comments; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.comments (
    id integer NOT NULL,
    issue_id integer,
    user_id integer,
    content text NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);





--
-- Name: comments_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.comments_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;





--
-- Name: comments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.comments_id_seq OWNED BY public.comments.id;



--
-- Name: conversations; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.conversations (
    id integer NOT NULL,
    user1_id integer,
    user2_id integer,
    last_message text,
    last_message_at timestamp without time zone DEFAULT now(),
    created_at timestamp without time zone DEFAULT now()
);





--
-- Name: conversations_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.conversations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;





--
-- Name: conversations_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.conversations_id_seq OWNED BY public.conversations.id;



--
-- Name: files; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.files (
    id integer NOT NULL,
    repository_id integer,
    file_path text NOT NULL,
    file_name character varying(255),
    file_size bigint,
    content text,
    version integer DEFAULT 1,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);





--
-- Name: files_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.files_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;





--
-- Name: files_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.files_id_seq OWNED BY public.files.id;



--
-- Name: follows; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.follows (
    id integer NOT NULL,
    follower_id integer,
    following_id integer,
    created_at timestamp without time zone DEFAULT now()
);





--
-- Name: follows_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.follows_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;





--
-- Name: follows_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.follows_id_seq OWNED BY public.follows.id;



--
-- Name: forks; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.forks (
    id integer NOT NULL,
    original_repo_id integer,
    forked_repo_id integer,
    forked_by integer,
    created_at timestamp without time zone DEFAULT now(),
    last_synced_at timestamp without time zone,
    synced_commits integer DEFAULT 0
);





--
-- Name: forks_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.forks_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;





--
-- Name: forks_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.forks_id_seq OWNED BY public.forks.id;



--
-- Name: forum_comments; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.forum_comments (
    id integer NOT NULL,
    thread_id integer,
    author_id integer,
    content text NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);





--
-- Name: forum_comments_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.forum_comments_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;





--
-- Name: forum_comments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.forum_comments_id_seq OWNED BY public.forum_comments.id;



--
-- Name: forum_threads; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.forum_threads (
    id integer NOT NULL,
    title character varying(200) NOT NULL,
    content text NOT NULL,
    author_id integer,
    category character varying(50) DEFAULT 'general'::character varying,
    views integer DEFAULT 0,
    is_pinned boolean DEFAULT false,
    is_locked boolean DEFAULT false,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);





--
-- Name: forum_threads_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.forum_threads_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;





--
-- Name: forum_threads_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.forum_threads_id_seq OWNED BY public.forum_threads.id;



--
-- Name: invoices; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.invoices (
    id integer NOT NULL,
    transaction_id integer,
    user_id integer,
    invoice_type character varying(20) NOT NULL,
    buyer_name character varying(100),
    buyer_document_type character varying(10),
    buyer_document_number character varying(20),
    buyer_address text,
    buyer_email character varying(100),
    buyer_phone character varying(20),
    invoice_number character varying(50),
    series character varying(4),
    correlative character varying(8),
    subtotal numeric(10,2),
    igv numeric(10,2),
    total numeric(10,2) NOT NULL,
    status character varying(20) DEFAULT 'issued'::character varying,
    pdf_url text,
    xml_url text,
    created_at timestamp without time zone DEFAULT now(),
    cancelled_at timestamp without time zone,
    CONSTRAINT invoices_buyer_document_type_check CHECK (((buyer_document_type)::text = ANY ((ARRAY['DNI'::character varying, 'RUC'::character varying, 'CE'::character varying, 'PASAPORTE'::character varying])::text[]))),
    CONSTRAINT invoices_invoice_type_check CHECK (((invoice_type)::text = ANY ((ARRAY['boleta'::character varying, 'factura'::character varying, 'recibo'::character varying])::text[]))),
    CONSTRAINT invoices_status_check CHECK (((status)::text = ANY ((ARRAY['issued'::character varying, 'cancelled'::character varying, 'paid'::character varying])::text[])))
);





--
-- Name: invoices_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.invoices_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;





--
-- Name: invoices_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.invoices_id_seq OWNED BY public.invoices.id;



--
-- Name: issues; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.issues (
    id integer NOT NULL,
    repository_id integer,
    title character varying(200) NOT NULL,
    description text,
    status character varying(20) DEFAULT 'open'::character varying,
    priority character varying(20) DEFAULT 'normal'::character varying,
    created_by integer,
    assigned_to integer,
    created_at timestamp without time zone DEFAULT now(),
    closed_at timestamp without time zone,
    closed_by integer,
    CONSTRAINT issues_priority_check CHECK (((priority)::text = ANY ((ARRAY['low'::character varying, 'normal'::character varying, 'high'::character varying, 'critical'::character varying])::text[]))),
    CONSTRAINT issues_status_check CHECK (((status)::text = ANY ((ARRAY['open'::character varying, 'closed'::character varying, 'in_progress'::character varying])::text[])))
);





--
-- Name: issues_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.issues_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;





--
-- Name: issues_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.issues_id_seq OWNED BY public.issues.id;



--
-- Name: messages; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.messages (
    id integer NOT NULL,
    conversation_id integer,
    sender_id integer,
    content text NOT NULL,
    is_read boolean DEFAULT false,
    read_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now()
);





--
-- Name: messages_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.messages_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;





--
-- Name: messages_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.messages_id_seq OWNED BY public.messages.id;



--
-- Name: notifications; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.notifications (
    id integer NOT NULL,
    user_id integer,
    type character varying(30) NOT NULL,
    title character varying(200) NOT NULL,
    message text,
    related_user_id integer,
    related_repository_id integer,
    related_issue_id integer,
    link text,
    is_read boolean DEFAULT false,
    created_at timestamp without time zone DEFAULT now(),
    read_at timestamp without time zone,
    related_pr_id integer
);





--
-- Name: notifications_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.notifications_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;





--
-- Name: notifications_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.notifications_id_seq OWNED BY public.notifications.id;



--
-- Name: payment_methods; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.payment_methods (
    id integer NOT NULL,
    user_id integer,
    card_last_four character varying(4),
    card_brand character varying(20),
    card_holder_name character varying(100),
    card_expiry_month integer,
    card_expiry_year integer,
    gateway_token character varying(255) NOT NULL,
    gateway_customer_id character varying(255),
    is_default boolean DEFAULT false,
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT now(),
    expires_at date,
    CONSTRAINT payment_methods_card_expiry_month_check CHECK (((card_expiry_month >= 1) AND (card_expiry_month <= 12)))
);





--
-- Name: payment_methods_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.payment_methods_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;





--
-- Name: payment_methods_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.payment_methods_id_seq OWNED BY public.payment_methods.id;



--
-- Name: pull_request_reviews; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.pull_request_reviews (
    id integer NOT NULL,
    pull_request_id integer,
    reviewer_id integer,
    status character varying(20),
    comment text,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now(),
    CONSTRAINT pull_request_reviews_status_check CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'approved'::character varying, 'changes_requested'::character varying, 'commented'::character varying])::text[])))
);





--
-- Name: pull_request_reviews_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.pull_request_reviews_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;





--
-- Name: pull_request_reviews_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.pull_request_reviews_id_seq OWNED BY public.pull_request_reviews.id;



--
-- Name: pull_requests; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.pull_requests (
    id integer NOT NULL,
    title character varying(200) NOT NULL,
    description text,
    from_repo_id integer,
    to_repo_id integer,
    from_branch character varying(100) DEFAULT 'main'::character varying,
    to_branch character varying(100) DEFAULT 'main'::character varying,
    status character varying(20) DEFAULT 'open'::character varying,
    created_by integer,
    created_at timestamp without time zone DEFAULT now(),
    merged_by integer,
    merged_at timestamp without time zone,
    closed_by integer,
    closed_at timestamp without time zone,
    CONSTRAINT pull_requests_status_check CHECK (((status)::text = ANY ((ARRAY['open'::character varying, 'merged'::character varying, 'closed'::character varying, 'draft'::character varying])::text[])))
);





--
-- Name: pull_requests_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.pull_requests_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;





--
-- Name: pull_requests_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.pull_requests_id_seq OWNED BY public.pull_requests.id;



--
-- Name: repositories; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.repositories (
    id integer NOT NULL,
    name character varying(100) NOT NULL,
    description text,
    repo_type character varying(20),
    visibility character varying(20) DEFAULT 'private'::character varying,
    owner_id integer,
    stars_count integer DEFAULT 0,
    forks_count integer DEFAULT 0,
    created_at timestamp without time zone DEFAULT now(),
    CONSTRAINT repositories_repo_type_check CHECK (((repo_type)::text = ANY ((ARRAY['game'::character varying, 'code'::character varying, 'txt'::character varying, 'mixed'::character varying])::text[]))),
    CONSTRAINT repositories_visibility_check CHECK (((visibility)::text = ANY ((ARRAY['public'::character varying, 'private'::character varying, 'unlisted'::character varying])::text[])))
);





--
-- Name: repositories_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.repositories_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;





--
-- Name: repositories_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.repositories_id_seq OWNED BY public.repositories.id;



--
-- Name: repository_tags; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.repository_tags (
    id integer NOT NULL,
    repository_id integer,
    tag_id integer,
    created_at timestamp without time zone DEFAULT now()
);





--
-- Name: repository_tags_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.repository_tags_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;





--
-- Name: repository_tags_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.repository_tags_id_seq OWNED BY public.repository_tags.id;



--
-- Name: stars; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.stars (
    user_id integer NOT NULL,
    repository_id integer NOT NULL,
    created_at timestamp without time zone DEFAULT now()
);





--
-- Name: subscriptions; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.subscriptions (
    id integer NOT NULL,
    user_id integer,
    plan_type character varying(20) NOT NULL,
    amount numeric(10,2),
    billing_period character varying(10),
    gateway_subscription_id character varying(255),
    payment_method_id integer,
    current_period_start timestamp without time zone,
    current_period_end timestamp without time zone,
    created_at timestamp without time zone DEFAULT now(),
    cancelled_at timestamp without time zone,
    status character varying(20) DEFAULT 'active'::character varying,
    CONSTRAINT subscriptions_billing_period_check CHECK (((billing_period)::text = ANY ((ARRAY['monthly'::character varying, 'yearly'::character varying])::text[]))),
    CONSTRAINT subscriptions_plan_type_check CHECK (((plan_type)::text = ANY ((ARRAY['free'::character varying, 'pro'::character varying, 'team'::character varying, 'enterprise'::character varying])::text[]))),
    CONSTRAINT subscriptions_status_check CHECK (((status)::text = ANY ((ARRAY['active'::character varying, 'cancelled'::character varying, 'expired'::character varying, 'past_due'::character varying])::text[])))
);





--
-- Name: subscriptions_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.subscriptions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;





--
-- Name: subscriptions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.subscriptions_id_seq OWNED BY public.subscriptions.id;



--
-- Name: tags; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.tags (
    id integer NOT NULL,
    name character varying(50) NOT NULL,
    color character varying(7) DEFAULT '#01c38e'::character varying,
    created_at timestamp without time zone DEFAULT now()
);





--
-- Name: tags_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.tags_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;





--
-- Name: tags_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.tags_id_seq OWNED BY public.tags.id;



--
-- Name: transactions; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.transactions (
    id integer NOT NULL,
    user_id integer,
    repository_id integer,
    token_id uuid,
    amount numeric(10,2) NOT NULL,
    currency character varying(3) DEFAULT 'PEN'::character varying,
    payment_method character varying(20),
    status character varying(20) DEFAULT 'pending'::character varying,
    gateway_transaction_id character varying(255),
    gateway_response jsonb,
    seller_id integer,
    created_at timestamp without time zone DEFAULT now(),
    completed_at timestamp without time zone,
    CONSTRAINT transactions_payment_method_check CHECK (((payment_method)::text = ANY ((ARRAY['credit_card'::character varying, 'debit_card'::character varying, 'yape'::character varying, 'plin'::character varying, 'transfer'::character varying, 'paypal'::character varying])::text[]))),
    CONSTRAINT transactions_status_check CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'completed'::character varying, 'failed'::character varying, 'refunded'::character varying])::text[])))
);





--
-- Name: transactions_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.transactions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;





--
-- Name: transactions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.transactions_id_seq OWNED BY public.transactions.id;



--
-- Name: users; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.users (
    id integer NOT NULL,
    username character varying(50) NOT NULL,
    email character varying(100) NOT NULL,
    password_hash text NOT NULL,
    avatar_url text,
    bio text,
    created_at timestamp without time zone DEFAULT now()
);





--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;





--
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;



--
-- Name: activity_log id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.activity_log ALTER COLUMN id SET DEFAULT nextval('public.activity_log_id_seq'::regclass);



--
-- Name: collaborators id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.collaborators ALTER COLUMN id SET DEFAULT nextval('public.collaborators_id_seq'::regclass);



--
-- Name: comments id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.comments ALTER COLUMN id SET DEFAULT nextval('public.comments_id_seq'::regclass);



--
-- Name: conversations id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.conversations ALTER COLUMN id SET DEFAULT nextval('public.conversations_id_seq'::regclass);



--
-- Name: files id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.files ALTER COLUMN id SET DEFAULT nextval('public.files_id_seq'::regclass);



--
-- Name: follows id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.follows ALTER COLUMN id SET DEFAULT nextval('public.follows_id_seq'::regclass);



--
-- Name: forks id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.forks ALTER COLUMN id SET DEFAULT nextval('public.forks_id_seq'::regclass);



--
-- Name: forum_comments id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.forum_comments ALTER COLUMN id SET DEFAULT nextval('public.forum_comments_id_seq'::regclass);



--
-- Name: forum_threads id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.forum_threads ALTER COLUMN id SET DEFAULT nextval('public.forum_threads_id_seq'::regclass);



--
-- Name: invoices id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.invoices ALTER COLUMN id SET DEFAULT nextval('public.invoices_id_seq'::regclass);



--
-- Name: issues id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.issues ALTER COLUMN id SET DEFAULT nextval('public.issues_id_seq'::regclass);



--
-- Name: messages id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.messages ALTER COLUMN id SET DEFAULT nextval('public.messages_id_seq'::regclass);



--
-- Name: notifications id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.notifications ALTER COLUMN id SET DEFAULT nextval('public.notifications_id_seq'::regclass);



--
-- Name: payment_methods id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.payment_methods ALTER COLUMN id SET DEFAULT nextval('public.payment_methods_id_seq'::regclass);



--
-- Name: pull_request_reviews id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.pull_request_reviews ALTER COLUMN id SET DEFAULT nextval('public.pull_request_reviews_id_seq'::regclass);



--
-- Name: pull_requests id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.pull_requests ALTER COLUMN id SET DEFAULT nextval('public.pull_requests_id_seq'::regclass);



--
-- Name: repositories id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.repositories ALTER COLUMN id SET DEFAULT nextval('public.repositories_id_seq'::regclass);



--
-- Name: repository_tags id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.repository_tags ALTER COLUMN id SET DEFAULT nextval('public.repository_tags_id_seq'::regclass);



--
-- Name: subscriptions id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.subscriptions ALTER COLUMN id SET DEFAULT nextval('public.subscriptions_id_seq'::regclass);



--
-- Name: tags id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.tags ALTER COLUMN id SET DEFAULT nextval('public.tags_id_seq'::regclass);



--
-- Name: transactions id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.transactions ALTER COLUMN id SET DEFAULT nextval('public.transactions_id_seq'::regclass);



--
-- Name: users id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);



--
-- Name: access_tokens access_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.access_tokens
    ADD CONSTRAINT access_tokens_pkey PRIMARY KEY (id);



--
-- Name: access_tokens access_tokens_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.access_tokens
    ADD CONSTRAINT access_tokens_token_hash_key UNIQUE (token_hash);



--
-- Name: activity_log activity_log_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.activity_log
    ADD CONSTRAINT activity_log_pkey PRIMARY KEY (id);



--
-- Name: collaborators collaborators_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.collaborators
    ADD CONSTRAINT collaborators_pkey PRIMARY KEY (id);



--
-- Name: collaborators collaborators_repository_id_user_id_key; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.collaborators
    ADD CONSTRAINT collaborators_repository_id_user_id_key UNIQUE (repository_id, user_id);



--
-- Name: comments comments_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.comments
    ADD CONSTRAINT comments_pkey PRIMARY KEY (id);



--
-- Name: conversations conversations_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.conversations
    ADD CONSTRAINT conversations_pkey PRIMARY KEY (id);



--
-- Name: conversations conversations_user1_id_user2_id_key; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.conversations
    ADD CONSTRAINT conversations_user1_id_user2_id_key UNIQUE (user1_id, user2_id);



--
-- Name: files files_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.files
    ADD CONSTRAINT files_pkey PRIMARY KEY (id);



--
-- Name: follows follows_follower_id_following_id_key; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.follows
    ADD CONSTRAINT follows_follower_id_following_id_key UNIQUE (follower_id, following_id);



--
-- Name: follows follows_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.follows
    ADD CONSTRAINT follows_pkey PRIMARY KEY (id);



--
-- Name: forks forks_original_repo_id_forked_by_key; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.forks
    ADD CONSTRAINT forks_original_repo_id_forked_by_key UNIQUE (original_repo_id, forked_by);



--
-- Name: forks forks_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.forks
    ADD CONSTRAINT forks_pkey PRIMARY KEY (id);



--
-- Name: forum_comments forum_comments_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.forum_comments
    ADD CONSTRAINT forum_comments_pkey PRIMARY KEY (id);



--
-- Name: forum_threads forum_threads_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.forum_threads
    ADD CONSTRAINT forum_threads_pkey PRIMARY KEY (id);



--
-- Name: invoices invoices_invoice_number_key; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_invoice_number_key UNIQUE (invoice_number);



--
-- Name: invoices invoices_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_pkey PRIMARY KEY (id);



--
-- Name: issues issues_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.issues
    ADD CONSTRAINT issues_pkey PRIMARY KEY (id);



--
-- Name: messages messages_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_pkey PRIMARY KEY (id);



--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);



--
-- Name: payment_methods payment_methods_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.payment_methods
    ADD CONSTRAINT payment_methods_pkey PRIMARY KEY (id);



--
-- Name: pull_request_reviews pull_request_reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.pull_request_reviews
    ADD CONSTRAINT pull_request_reviews_pkey PRIMARY KEY (id);



--
-- Name: pull_request_reviews pull_request_reviews_pull_request_id_reviewer_id_key; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.pull_request_reviews
    ADD CONSTRAINT pull_request_reviews_pull_request_id_reviewer_id_key UNIQUE (pull_request_id, reviewer_id);



--
-- Name: pull_requests pull_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.pull_requests
    ADD CONSTRAINT pull_requests_pkey PRIMARY KEY (id);



--
-- Name: repositories repositories_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.repositories
    ADD CONSTRAINT repositories_pkey PRIMARY KEY (id);



--
-- Name: repository_tags repository_tags_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.repository_tags
    ADD CONSTRAINT repository_tags_pkey PRIMARY KEY (id);



--
-- Name: repository_tags repository_tags_repository_id_tag_id_key; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.repository_tags
    ADD CONSTRAINT repository_tags_repository_id_tag_id_key UNIQUE (repository_id, tag_id);



--
-- Name: stars stars_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.stars
    ADD CONSTRAINT stars_pkey PRIMARY KEY (user_id, repository_id);



--
-- Name: subscriptions subscriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.subscriptions
    ADD CONSTRAINT subscriptions_pkey PRIMARY KEY (id);



--
-- Name: tags tags_name_key; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.tags
    ADD CONSTRAINT tags_name_key UNIQUE (name);



--
-- Name: tags tags_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.tags
    ADD CONSTRAINT tags_pkey PRIMARY KEY (id);



--
-- Name: transactions transactions_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_pkey PRIMARY KEY (id);



--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);



--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);



--
-- Name: users users_username_key; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_username_key UNIQUE (username);



--
-- Name: idx_activity_repository; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_activity_repository ON public.activity_log USING btree (repository_id);



--
-- Name: idx_activity_user; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_activity_user ON public.activity_log USING btree (user_id);



--
-- Name: idx_comments_issue; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_comments_issue ON public.comments USING btree (issue_id);



--
-- Name: idx_files_repository; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_files_repository ON public.files USING btree (repository_id);



--
-- Name: idx_forum_comments_thread; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_forum_comments_thread ON public.forum_comments USING btree (thread_id);



--
-- Name: idx_forum_threads_category; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_forum_threads_category ON public.forum_threads USING btree (category);



--
-- Name: idx_forum_threads_created; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_forum_threads_created ON public.forum_threads USING btree (created_at DESC);



--
-- Name: idx_messages_conversation; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_messages_conversation ON public.messages USING btree (conversation_id);



--
-- Name: idx_notifications_read; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_notifications_read ON public.notifications USING btree (is_read);



--
-- Name: idx_notifications_user; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_notifications_user ON public.notifications USING btree (user_id);



--
-- Name: idx_pull_requests_status; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_pull_requests_status ON public.pull_requests USING btree (status);



--
-- Name: idx_pull_requests_to; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_pull_requests_to ON public.pull_requests USING btree (to_repo_id);



--
-- Name: idx_repositories_owner; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_repositories_owner ON public.repositories USING btree (owner_id);



--
-- Name: idx_repositories_visibility; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_repositories_visibility ON public.repositories USING btree (visibility);



--
-- Name: access_tokens access_tokens_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.access_tokens
    ADD CONSTRAINT access_tokens_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);



--
-- Name: access_tokens access_tokens_repository_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.access_tokens
    ADD CONSTRAINT access_tokens_repository_id_fkey FOREIGN KEY (repository_id) REFERENCES public.repositories(id) ON DELETE CASCADE;



--
-- Name: activity_log activity_log_file_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.activity_log
    ADD CONSTRAINT activity_log_file_id_fkey FOREIGN KEY (file_id) REFERENCES public.files(id) ON DELETE SET NULL;



--
-- Name: activity_log activity_log_issue_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.activity_log
    ADD CONSTRAINT activity_log_issue_id_fkey FOREIGN KEY (issue_id) REFERENCES public.issues(id) ON DELETE SET NULL;



--
-- Name: activity_log activity_log_repository_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.activity_log
    ADD CONSTRAINT activity_log_repository_id_fkey FOREIGN KEY (repository_id) REFERENCES public.repositories(id) ON DELETE CASCADE;



--
-- Name: activity_log activity_log_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.activity_log
    ADD CONSTRAINT activity_log_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;



--
-- Name: collaborators collaborators_invited_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.collaborators
    ADD CONSTRAINT collaborators_invited_by_fkey FOREIGN KEY (invited_by) REFERENCES public.users(id);



--
-- Name: collaborators collaborators_repository_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.collaborators
    ADD CONSTRAINT collaborators_repository_id_fkey FOREIGN KEY (repository_id) REFERENCES public.repositories(id) ON DELETE CASCADE;



--
-- Name: collaborators collaborators_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.collaborators
    ADD CONSTRAINT collaborators_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;



--
-- Name: comments comments_issue_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.comments
    ADD CONSTRAINT comments_issue_id_fkey FOREIGN KEY (issue_id) REFERENCES public.issues(id) ON DELETE CASCADE;



--
-- Name: comments comments_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.comments
    ADD CONSTRAINT comments_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;



--
-- Name: conversations conversations_user1_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.conversations
    ADD CONSTRAINT conversations_user1_id_fkey FOREIGN KEY (user1_id) REFERENCES public.users(id) ON DELETE CASCADE;



--
-- Name: conversations conversations_user2_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.conversations
    ADD CONSTRAINT conversations_user2_id_fkey FOREIGN KEY (user2_id) REFERENCES public.users(id) ON DELETE CASCADE;



--
-- Name: files files_repository_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.files
    ADD CONSTRAINT files_repository_id_fkey FOREIGN KEY (repository_id) REFERENCES public.repositories(id) ON DELETE CASCADE;



--
-- Name: follows follows_follower_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.follows
    ADD CONSTRAINT follows_follower_id_fkey FOREIGN KEY (follower_id) REFERENCES public.users(id) ON DELETE CASCADE;



--
-- Name: follows follows_following_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.follows
    ADD CONSTRAINT follows_following_id_fkey FOREIGN KEY (following_id) REFERENCES public.users(id) ON DELETE CASCADE;



--
-- Name: forks forks_forked_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.forks
    ADD CONSTRAINT forks_forked_by_fkey FOREIGN KEY (forked_by) REFERENCES public.users(id) ON DELETE CASCADE;



--
-- Name: forks forks_forked_repo_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.forks
    ADD CONSTRAINT forks_forked_repo_id_fkey FOREIGN KEY (forked_repo_id) REFERENCES public.repositories(id) ON DELETE CASCADE;



--
-- Name: forks forks_original_repo_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.forks
    ADD CONSTRAINT forks_original_repo_id_fkey FOREIGN KEY (original_repo_id) REFERENCES public.repositories(id) ON DELETE CASCADE;



--
-- Name: forum_comments forum_comments_author_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.forum_comments
    ADD CONSTRAINT forum_comments_author_id_fkey FOREIGN KEY (author_id) REFERENCES public.users(id) ON DELETE CASCADE;



--
-- Name: forum_comments forum_comments_thread_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.forum_comments
    ADD CONSTRAINT forum_comments_thread_id_fkey FOREIGN KEY (thread_id) REFERENCES public.forum_threads(id) ON DELETE CASCADE;



--
-- Name: forum_threads forum_threads_author_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.forum_threads
    ADD CONSTRAINT forum_threads_author_id_fkey FOREIGN KEY (author_id) REFERENCES public.users(id) ON DELETE CASCADE;



--
-- Name: invoices invoices_transaction_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_transaction_id_fkey FOREIGN KEY (transaction_id) REFERENCES public.transactions(id) ON DELETE CASCADE;



--
-- Name: invoices invoices_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;



--
-- Name: issues issues_assigned_to_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.issues
    ADD CONSTRAINT issues_assigned_to_fkey FOREIGN KEY (assigned_to) REFERENCES public.users(id);



--
-- Name: issues issues_closed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.issues
    ADD CONSTRAINT issues_closed_by_fkey FOREIGN KEY (closed_by) REFERENCES public.users(id);



--
-- Name: issues issues_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.issues
    ADD CONSTRAINT issues_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE CASCADE;



--
-- Name: issues issues_repository_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.issues
    ADD CONSTRAINT issues_repository_id_fkey FOREIGN KEY (repository_id) REFERENCES public.repositories(id) ON DELETE CASCADE;



--
-- Name: messages messages_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES public.conversations(id) ON DELETE CASCADE;



--
-- Name: messages messages_sender_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES public.users(id) ON DELETE CASCADE;



--
-- Name: notifications notifications_related_issue_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_related_issue_id_fkey FOREIGN KEY (related_issue_id) REFERENCES public.issues(id) ON DELETE CASCADE;



--
-- Name: notifications notifications_related_pr_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_related_pr_id_fkey FOREIGN KEY (related_pr_id) REFERENCES public.pull_requests(id) ON DELETE CASCADE;



--
-- Name: notifications notifications_related_repository_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_related_repository_id_fkey FOREIGN KEY (related_repository_id) REFERENCES public.repositories(id) ON DELETE CASCADE;



--
-- Name: notifications notifications_related_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_related_user_id_fkey FOREIGN KEY (related_user_id) REFERENCES public.users(id);



--
-- Name: notifications notifications_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;



--
-- Name: payment_methods payment_methods_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.payment_methods
    ADD CONSTRAINT payment_methods_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;



--
-- Name: pull_request_reviews pull_request_reviews_pull_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.pull_request_reviews
    ADD CONSTRAINT pull_request_reviews_pull_request_id_fkey FOREIGN KEY (pull_request_id) REFERENCES public.pull_requests(id) ON DELETE CASCADE;



--
-- Name: pull_request_reviews pull_request_reviews_reviewer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.pull_request_reviews
    ADD CONSTRAINT pull_request_reviews_reviewer_id_fkey FOREIGN KEY (reviewer_id) REFERENCES public.users(id) ON DELETE CASCADE;



--
-- Name: pull_requests pull_requests_closed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.pull_requests
    ADD CONSTRAINT pull_requests_closed_by_fkey FOREIGN KEY (closed_by) REFERENCES public.users(id);



--
-- Name: pull_requests pull_requests_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.pull_requests
    ADD CONSTRAINT pull_requests_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE CASCADE;



--
-- Name: pull_requests pull_requests_from_repo_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.pull_requests
    ADD CONSTRAINT pull_requests_from_repo_id_fkey FOREIGN KEY (from_repo_id) REFERENCES public.repositories(id) ON DELETE CASCADE;



--
-- Name: pull_requests pull_requests_merged_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.pull_requests
    ADD CONSTRAINT pull_requests_merged_by_fkey FOREIGN KEY (merged_by) REFERENCES public.users(id);



--
-- Name: pull_requests pull_requests_to_repo_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.pull_requests
    ADD CONSTRAINT pull_requests_to_repo_id_fkey FOREIGN KEY (to_repo_id) REFERENCES public.repositories(id) ON DELETE CASCADE;



--
-- Name: repositories repositories_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.repositories
    ADD CONSTRAINT repositories_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id) ON DELETE CASCADE;



--
-- Name: repository_tags repository_tags_repository_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.repository_tags
    ADD CONSTRAINT repository_tags_repository_id_fkey FOREIGN KEY (repository_id) REFERENCES public.repositories(id) ON DELETE CASCADE;



--
-- Name: repository_tags repository_tags_tag_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.repository_tags
    ADD CONSTRAINT repository_tags_tag_id_fkey FOREIGN KEY (tag_id) REFERENCES public.tags(id) ON DELETE CASCADE;



--
-- Name: stars stars_repository_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.stars
    ADD CONSTRAINT stars_repository_id_fkey FOREIGN KEY (repository_id) REFERENCES public.repositories(id) ON DELETE CASCADE;



--
-- Name: stars stars_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.stars
    ADD CONSTRAINT stars_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;



--
-- Name: subscriptions subscriptions_payment_method_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.subscriptions
    ADD CONSTRAINT subscriptions_payment_method_id_fkey FOREIGN KEY (payment_method_id) REFERENCES public.payment_methods(id);



--
-- Name: subscriptions subscriptions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.subscriptions
    ADD CONSTRAINT subscriptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;



--
-- Name: transactions transactions_repository_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_repository_id_fkey FOREIGN KEY (repository_id) REFERENCES public.repositories(id) ON DELETE CASCADE;



--
-- Name: transactions transactions_seller_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_seller_id_fkey FOREIGN KEY (seller_id) REFERENCES public.users(id);



--
-- Name: transactions transactions_token_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_token_id_fkey FOREIGN KEY (token_id) REFERENCES public.access_tokens(id);



--
-- Name: transactions transactions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
-- PostgreSQL 16+. Ejecutar UNA VEZ después de restaurar devdb_backup.sql.
-- Migración atómica; no requiere conectarse a la base original desde ChatGPT.
BEGIN;
SET LOCAL search_path = public, pg_catalog;
LOCK TABLE public.access_tokens, public.collaborators, public.repositories,
 public.conversations, public.messages, public.notifications, public.invoices IN ACCESS EXCLUSIVE MODE;

-- 1FN: sustituir listas multivaluadas por relaciones con claves compuestas.
CREATE TABLE public.permissions (
 code text PRIMARY KEY CHECK (btrim(code) <> '')
);
INSERT INTO public.permissions(code)
 SELECT DISTINCT p FROM (
 SELECT unnest(permissions) AS p FROM public.access_tokens
 UNION ALL SELECT unnest(permissions) FROM public.collaborators
 UNION ALL SELECT 'view') s WHERE p IS NOT NULL;
CREATE TABLE public.access_token_permissions (
 token_id uuid NOT NULL REFERENCES public.access_tokens(id) ON DELETE CASCADE,
 permission_code text NOT NULL REFERENCES public.permissions(code),
 PRIMARY KEY(token_id, permission_code)
);
CREATE TABLE public.collaborator_permissions (
 collaborator_id integer NOT NULL REFERENCES public.collaborators(id) ON DELETE CASCADE,
 permission_code text NOT NULL REFERENCES public.permissions(code),
 PRIMARY KEY(collaborator_id, permission_code)
);
INSERT INTO public.access_token_permissions
 SELECT DISTINCT id, p FROM public.access_tokens CROSS JOIN LATERAL unnest(permissions) p WHERE p IS NOT NULL;
INSERT INTO public.collaborator_permissions
 SELECT DISTINCT id, p FROM public.collaborators CROSS JOIN LATERAL unnest(permissions) p WHERE p IS NOT NULL;
ALTER TABLE public.access_tokens DROP COLUMN permissions;
ALTER TABLE public.collaborators DROP COLUMN permissions;
-- No se asignan permisos implícitos nuevos: la aplicación debe insertar cada permiso.

-- 3FN: datos derivados se consultan mediante vistas.
-- Archivo histórico separado para conservar exactamente las cachés del respaldo,
-- incluso cuando no coinciden con los registros fuente.
CREATE SCHEMA migration_archive;
REVOKE ALL ON SCHEMA migration_archive FROM PUBLIC;
CREATE TABLE migration_archive.repository_caches AS
 SELECT id, stars_count, forks_count FROM public.repositories;
CREATE TABLE migration_archive.conversation_caches AS
 SELECT id, last_message, last_message_at FROM public.conversations;
CREATE TABLE migration_archive.read_flags AS
 SELECT 'messages'::text AS source_table,id,is_read,read_at FROM public.messages
 UNION ALL SELECT 'notifications',id,is_read,read_at FROM public.notifications;
-- No inferir una fecha de lectura que el respaldo no registró.
-- Migrar flags sin fecha a un hecho independiente.
CREATE TABLE public.message_read_receipts (
 message_id integer PRIMARY KEY REFERENCES public.messages(id) ON DELETE CASCADE,
 read_at timestamp without time zone
);
INSERT INTO public.message_read_receipts SELECT id,read_at FROM public.messages WHERE is_read IS TRUE OR read_at IS NOT NULL;
CREATE TABLE public.notification_read_receipts (
 notification_id integer PRIMARY KEY REFERENCES public.notifications(id) ON DELETE CASCADE,
 read_at timestamp without time zone
);
INSERT INTO public.notification_read_receipts SELECT id,read_at FROM public.notifications WHERE is_read IS TRUE OR read_at IS NOT NULL;
ALTER TABLE public.messages DROP COLUMN is_read, DROP COLUMN read_at;
ALTER TABLE public.notifications DROP COLUMN is_read, DROP COLUMN read_at;
ALTER TABLE public.repositories DROP COLUMN stars_count, DROP COLUMN forks_count;
ALTER TABLE public.conversations DROP COLUMN last_message, DROP COLUMN last_message_at;
CREATE VIEW public.v_repositories AS
 SELECT r.*, (SELECT count(*) FROM public.stars s WHERE s.repository_id=r.id) AS stars_count,
 (SELECT count(*) FROM public.forks f WHERE f.original_repo_id=r.id) AS forks_count
 FROM public.repositories r;
CREATE VIEW public.v_conversations AS
 SELECT c.*, m.content AS last_message, m.created_at AS last_message_at
 FROM public.conversations c LEFT JOIN LATERAL
 (SELECT content,created_at FROM public.messages WHERE conversation_id=c.id
 ORDER BY created_at DESC NULLS LAST,id DESC LIMIT 1) m ON true;
CREATE VIEW public.v_messages AS
 SELECT m.*,r.message_id IS NOT NULL AS is_read,r.read_at
 FROM public.messages m LEFT JOIN public.message_read_receipts r ON r.message_id=m.id;
CREATE VIEW public.v_notifications AS
 SELECT n.*,r.notification_id IS NOT NULL AS is_read,r.read_at
 FROM public.notifications n LEFT JOIN public.notification_read_receipts r ON r.notification_id=n.id;

-- Dependencia transitiva invoice -> transaction -> comprador.
-- Si los datos no respaldan esta regla, abortar para no perder diferencias.
DO $$
BEGIN
 IF EXISTS(SELECT 1 FROM public.invoices i LEFT JOIN public.transactions t ON t.id=i.transaction_id
 WHERE i.transaction_id IS NULL OR i.user_id IS DISTINCT FROM t.user_id)
 THEN RAISE EXCEPTION 'Hay facturas sin transacción o con comprador distinto. Resolver antes de migrar.'; END IF;
 IF EXISTS(SELECT 1 FROM public.invoices WHERE subtotal IS NULL OR igv IS NULL OR total <> subtotal+igv)
 THEN RAISE EXCEPTION 'Hay importes de factura incompletos o inconsistentes.'; END IF;
END $$;
ALTER TABLE public.invoices ALTER COLUMN transaction_id SET NOT NULL;
ALTER TABLE public.invoices ALTER COLUMN subtotal SET NOT NULL, ALTER COLUMN igv SET NOT NULL;
ALTER TABLE public.invoices DROP COLUMN user_id, DROP COLUMN total;
CREATE VIEW public.v_invoices AS
 SELECT i.*,t.user_id,i.subtotal+i.igv AS total
 FROM public.invoices i JOIN public.transactions t ON t.id=i.transaction_id;
-- Datos buyer_*: instantánea fiscal al emitir; no son el perfil actual del usuario.

-- Auditoría: snapshots históricos, no referencias con borrado en cascada.
CREATE SCHEMA audit;
REVOKE ALL ON SCHEMA audit FROM PUBLIC;
CREATE TABLE audit.row_changes (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 db_session_user text NOT NULL,
 application_actor text,
 transaction_id bigint NOT NULL,
 table_schema text NOT NULL,
 table_name text NOT NULL,
 operation text NOT NULL CHECK(operation IN ('INSERT','UPDATE','DELETE','TRUNCATE')),
 old_row jsonb,
 new_row jsonb
);
CREATE FUNCTION audit.capture_change() RETURNS trigger
 LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE before_data jsonb; after_data jsonb;
BEGIN
 IF TG_OP IN ('UPDATE','DELETE') THEN before_data := to_jsonb(OLD); END IF;
 IF TG_OP IN ('INSERT','UPDATE') THEN after_data := to_jsonb(NEW); END IF;
 -- No duplicar hashes de contraseñas/tokens ni credenciales de pasarela.
 before_data := before_data - ARRAY['password_hash','token_hash','gateway_token','gateway_response'];
 after_data := after_data - ARRAY['password_hash','token_hash','gateway_token','gateway_response'];
 INSERT INTO audit.row_changes(db_session_user,application_actor,transaction_id,
 table_schema,table_name,operation,old_row,new_row)
 VALUES(session_user,current_setting('app.actor_id',true),txid_current(),
 TG_TABLE_SCHEMA,TG_TABLE_NAME,TG_OP,before_data,after_data);
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION audit.capture_change() FROM PUBLIC;
CREATE FUNCTION audit.block_mutation() RETURNS trigger
 LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN RAISE EXCEPTION 'Auditoría histórica: UPDATE, DELETE y TRUNCATE prohibidos'; END $$;
CREATE TRIGGER protect_audit_rows BEFORE UPDATE OR DELETE ON audit.row_changes
 FOR EACH ROW EXECUTE FUNCTION audit.block_mutation();
CREATE TRIGGER protect_audit_truncate BEFORE TRUNCATE ON audit.row_changes
 FOR EACH STATEMENT EXECUTE FUNCTION audit.block_mutation();
REVOKE ALL ON ALL TABLES IN SCHEMA audit FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA audit FROM PUBLIC;

-- Automatizar fecha de edición.
CREATE FUNCTION public.set_updated_at() RETURNS trigger
 LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN NEW.updated_at := clock_timestamp(); RETURN NEW; END $$;
DO $$
DECLARE t record;
BEGIN
 FOR t IN SELECT table_name FROM information_schema.tables
 WHERE table_schema='public' AND table_type='BASE TABLE'
 LOOP
 EXECUTE format('CREATE TRIGGER audit_changes AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION audit.capture_change()',t.table_name);
 EXECUTE format('CREATE TRIGGER audit_truncate AFTER TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION audit.capture_change()',t.table_name);
 IF EXISTS(SELECT 1 FROM information_schema.columns c WHERE c.table_schema='public'
 AND c.table_name=t.table_name AND c.column_name='updated_at') THEN
 EXECUTE format('CREATE TRIGGER touch_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()',t.table_name);
 END IF;
 END LOOP;
END $$;

-- Integridad dinámica: el remitente debe pertenecer a la conversación.
CREATE FUNCTION public.validate_message_sender() RETURNS trigger
 LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF NEW.conversation_id IS NULL OR NEW.sender_id IS NULL OR NOT EXISTS(
 SELECT 1 FROM public.conversations c WHERE c.id=NEW.conversation_id
 AND NEW.sender_id IN(c.user1_id,c.user2_id) FOR SHARE)
 THEN RAISE EXCEPTION 'El remitente no pertenece a la conversación'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_sender BEFORE INSERT OR UPDATE ON public.messages
 FOR EACH ROW EXECUTE FUNCTION public.validate_message_sender();
-- Mantener la regla ante cambios posteriores de participantes.
CREATE FUNCTION public.freeze_conversation_participants() RETURNS trigger
 LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF NEW.user1_id IS DISTINCT FROM OLD.user1_id OR NEW.user2_id IS DISTINCT FROM OLD.user2_id
 THEN RAISE EXCEPTION 'Participantes inmutables: crear otra conversación'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER freeze_participants BEFORE UPDATE ON public.conversations
 FOR EACH ROW EXECUTE FUNCTION public.freeze_conversation_participants();
ALTER TABLE public.access_tokens ADD CONSTRAINT token_usage_valid
 CHECK(uses_count IS NOT NULL AND uses_count>=0 AND (max_uses IS NULL OR (max_uses>=0 AND uses_count<=max_uses)));
ALTER TABLE public.transactions ADD CONSTRAINT transaction_amount_valid CHECK(amount>=0);
ALTER TABLE public.invoices ADD CONSTRAINT invoice_amounts_valid CHECK(subtotal>=0 AND igv>=0);
CREATE INDEX message_latest_idx ON public.messages(conversation_id,created_at DESC,id DESC);
COMMIT;


SET search_path = public, pg_catalog;
