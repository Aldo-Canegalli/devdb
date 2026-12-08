-- DevDB: estructura y datos FICTICIOS para demostracion en phpMyAdmin / MariaDB Docker.
-- DevDB para MariaDB 10.4+. Estructura final en 3FN.
SET NAMES utf8mb4;
SET time_zone = '+00:00';

CREATE TABLE access_tokens (
  id char(36) DEFAULT (UUID()) NOT NULL,
  repository_id integer,
  created_by integer,
  token_hash varchar(255) NOT NULL,
  max_uses integer,
  uses_count integer DEFAULT 0,
  expires_at datetime(3),
  is_revoked boolean DEFAULT false,
  created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  last_used_at datetime(3),
  CONSTRAINT access_tokens_pkey PRIMARY KEY (id),
  CONSTRAINT access_tokens_token_hash_key UNIQUE (token_hash),
  CONSTRAINT token_usage_valid CHECK(uses_count IS NOT NULL AND uses_count>=0 AND (max_uses IS NULL OR (max_uses>=0 AND uses_count<=max_uses)))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE activity_log (
  id bigint NOT NULL AUTO_INCREMENT,
  user_id integer,
  repository_id integer,
  file_id integer,
  issue_id integer,
  action varchar(50) NOT NULL,
  action_type varchar(20),
  details json,
  ip_address varchar(45),
  user_agent text,
  created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT activity_log_action_type_check CHECK (action_type IN ('create','update','delete','view','download','star','fork','comment')),
  CONSTRAINT activity_log_pkey PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE collaborators (
  id integer NOT NULL AUTO_INCREMENT,
  repository_id integer,
  user_id integer,
  role varchar(20) NOT NULL,
  invited_by integer,
  invited_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  accepted_at datetime(3),
  created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT collaborators_role_check CHECK (role IN ('owner','maintainer','writer','reader','tester')),
  CONSTRAINT collaborators_pkey PRIMARY KEY (id),
  CONSTRAINT collaborators_repository_id_user_id_key UNIQUE (repository_id, user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE comments (
  id integer NOT NULL AUTO_INCREMENT,
  issue_id integer,
  user_id integer,
  content text NOT NULL,
  created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  updated_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT comments_pkey PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE conversations (
  id integer NOT NULL AUTO_INCREMENT,
  user1_id integer,
  user2_id integer,
  created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT conversations_pkey PRIMARY KEY (id),
  CONSTRAINT conversations_user1_id_user2_id_key UNIQUE (user1_id, user2_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE files (
  id integer NOT NULL AUTO_INCREMENT,
  repository_id integer,
  file_path varchar(255) COLLATE utf8mb4_bin NOT NULL,
  file_name varchar(255),
  file_size bigint,
  content longtext,
  mime_type varchar(150) DEFAULT 'text/plain',
  storage_path varchar(500) DEFAULT NULL,
  is_binary boolean DEFAULT false,
  version integer DEFAULT 1,
  created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  updated_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT files_pkey PRIMARY KEY (id),
  CONSTRAINT files_repository_path_unique UNIQUE(repository_id,file_path)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE follows (
  id integer NOT NULL AUTO_INCREMENT,
  follower_id integer,
  following_id integer,
  created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT follows_follower_id_following_id_key UNIQUE (follower_id, following_id),
  CONSTRAINT follows_pkey PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE forks (
  id integer NOT NULL AUTO_INCREMENT,
  original_repo_id integer,
  forked_repo_id integer,
  forked_by integer,
  created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  last_synced_at datetime(3),
  synced_commits integer DEFAULT 0,
  CONSTRAINT forks_original_repo_id_forked_by_key UNIQUE (original_repo_id, forked_by),
  CONSTRAINT forks_pkey PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE forum_comments (
  id integer NOT NULL AUTO_INCREMENT,
  thread_id integer,
  author_id integer,
  content text NOT NULL,
  created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  updated_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT forum_comments_pkey PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE forum_threads (
  id integer NOT NULL AUTO_INCREMENT,
  title varchar(200) NOT NULL,
  content text NOT NULL,
  author_id integer,
  category varchar(50) DEFAULT 'general',
  views integer DEFAULT 0,
  is_pinned boolean DEFAULT false,
  is_locked boolean DEFAULT false,
  created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  updated_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT forum_threads_pkey PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE invoices (
  id integer NOT NULL AUTO_INCREMENT,
  transaction_id integer NOT NULL,
  invoice_type varchar(20) NOT NULL,
  buyer_name varchar(100),
  buyer_document_type varchar(10),
  buyer_document_number varchar(20),
  buyer_address text,
  buyer_email varchar(100),
  buyer_phone varchar(20),
  invoice_number varchar(50),
  series varchar(4),
  correlative varchar(8),
  subtotal numeric(10,2) NOT NULL,
  igv numeric(10,2) NOT NULL,
  status varchar(20) DEFAULT 'issued',
  pdf_url text,
  xml_url text,
  created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  cancelled_at datetime(3),
  CONSTRAINT invoices_buyer_document_type_check CHECK (buyer_document_type IN ('DNI','RUC','CE','PASAPORTE')),
  CONSTRAINT invoices_invoice_type_check CHECK (invoice_type IN ('boleta','factura','recibo')),
  CONSTRAINT invoices_status_check CHECK (status IN ('issued','cancelled','paid')),
  CONSTRAINT invoices_invoice_number_key UNIQUE (invoice_number),
  CONSTRAINT invoices_pkey PRIMARY KEY (id),
  CONSTRAINT invoice_amounts_valid CHECK(subtotal>=0 AND igv>=0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE issues (
  id integer NOT NULL AUTO_INCREMENT,
  repository_id integer,
  title varchar(200) NOT NULL,
  description text,
  status varchar(20) DEFAULT 'open',
  priority varchar(20) DEFAULT 'normal',
  created_by integer,
  assigned_to integer,
  created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  closed_at datetime(3),
  closed_by integer,
  CONSTRAINT issues_priority_check CHECK (priority IN ('low','normal','high','critical')),
  CONSTRAINT issues_status_check CHECK (status IN ('open','closed','in_progress')),
  CONSTRAINT issues_pkey PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE messages (
  id integer NOT NULL AUTO_INCREMENT,
  conversation_id integer,
  sender_id integer,
  content text NOT NULL,
  created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT messages_pkey PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE notifications (
  id integer NOT NULL AUTO_INCREMENT,
  user_id integer,
  type varchar(30) NOT NULL,
  title varchar(200) NOT NULL,
  message text,
  related_user_id integer,
  related_repository_id integer,
  related_issue_id integer,
  link text,
  created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  related_pr_id integer,
  CONSTRAINT notifications_pkey PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE payment_methods (
  id integer NOT NULL AUTO_INCREMENT,
  user_id integer,
  card_last_four varchar(4),
  card_brand varchar(20),
  card_holder_name varchar(100),
  card_expiry_month integer,
  card_expiry_year integer,
  gateway_token varchar(255) NOT NULL,
  gateway_customer_id varchar(255),
  is_default boolean DEFAULT false,
  is_active boolean DEFAULT true,
  created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  expires_at date,
  CONSTRAINT payment_methods_card_expiry_month_check CHECK (((card_expiry_month >= 1) AND (card_expiry_month <= 12))),
  CONSTRAINT payment_methods_pkey PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE pull_request_reviews (
  id integer NOT NULL AUTO_INCREMENT,
  pull_request_id integer,
  reviewer_id integer,
  status varchar(20),
  comment text,
  created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  updated_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT pull_request_reviews_status_check CHECK (status IN ('pending','approved','changes_requested','commented')),
  CONSTRAINT pull_request_reviews_pkey PRIMARY KEY (id),
  CONSTRAINT pull_request_reviews_pull_request_id_reviewer_id_key UNIQUE (pull_request_id, reviewer_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE pull_requests (
  id integer NOT NULL AUTO_INCREMENT,
  title varchar(200) NOT NULL,
  description text,
  from_repo_id integer,
  to_repo_id integer,
  from_branch varchar(100) DEFAULT 'main',
  to_branch varchar(100) DEFAULT 'main',
  status varchar(20) DEFAULT 'open',
  created_by integer,
  created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  merged_by integer,
  merged_at datetime(3),
  closed_by integer,
  closed_at datetime(3),
  CONSTRAINT pull_requests_status_check CHECK (status IN ('open','merged','closed','draft')),
  CONSTRAINT pull_requests_pkey PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE repositories (
  id integer NOT NULL AUTO_INCREMENT,
  name varchar(100) NOT NULL,
  description text,
  repo_type varchar(20),
  visibility varchar(20) DEFAULT 'private',
  cover_image varchar(500) DEFAULT NULL,
  cover_position varchar(30) DEFAULT '50% 50%',
  owner_id integer,
  created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT repositories_repo_type_check CHECK (repo_type IN ('game','code','document','txt','mixed')),
  CONSTRAINT repositories_visibility_check CHECK (visibility IN ('public','private','unlisted')),
  CONSTRAINT repositories_pkey PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE repository_tags (
  id integer NOT NULL AUTO_INCREMENT,
  repository_id integer,
  tag_id integer,
  created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT repository_tags_pkey PRIMARY KEY (id),
  CONSTRAINT repository_tags_repository_id_tag_id_key UNIQUE (repository_id, tag_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE stars (
  user_id integer NOT NULL,
  repository_id integer NOT NULL,
  created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT stars_pkey PRIMARY KEY (user_id, repository_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE subscriptions (
  id integer NOT NULL AUTO_INCREMENT,
  user_id integer,
  plan_type varchar(20) NOT NULL,
  amount numeric(10,2),
  billing_period varchar(10),
  gateway_subscription_id varchar(255),
  payment_method_id integer,
  current_period_start datetime(3),
  current_period_end datetime(3),
  created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  cancelled_at datetime(3),
  status varchar(20) DEFAULT 'active',
  CONSTRAINT subscriptions_billing_period_check CHECK (billing_period IN ('monthly','yearly')),
  CONSTRAINT subscriptions_plan_type_check CHECK (plan_type IN ('free','pro','team','enterprise')),
  CONSTRAINT subscriptions_status_check CHECK (status IN ('active','cancelled','expired','past_due')),
  CONSTRAINT subscriptions_pkey PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE tags (
  id integer NOT NULL AUTO_INCREMENT,
  name varchar(50) NOT NULL,
  color varchar(7) DEFAULT '#01c38e',
  created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT tags_name_key UNIQUE (name),
  CONSTRAINT tags_pkey PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE transactions (
  id integer NOT NULL AUTO_INCREMENT,
  user_id integer,
  repository_id integer,
  token_id char(36),
  amount numeric(10,2) NOT NULL,
  currency varchar(3) DEFAULT 'PEN',
  payment_method varchar(20),
  status varchar(20) DEFAULT 'pending',
  gateway_transaction_id varchar(255),
  gateway_response json,
  seller_id integer,
  created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  completed_at datetime(3),
  CONSTRAINT transactions_payment_method_check CHECK (payment_method IN ('credit_card','debit_card','yape','plin','transfer','paypal')),
  CONSTRAINT transactions_status_check CHECK (status IN ('pending','completed','failed','refunded')),
  CONSTRAINT transactions_pkey PRIMARY KEY (id),
  CONSTRAINT transaction_amount_valid CHECK(amount>=0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE users (
  id integer NOT NULL AUTO_INCREMENT,
  username varchar(50) NOT NULL,
  email varchar(100) NOT NULL,
  password_hash text NOT NULL,
  avatar_url text,
  bio text,
  created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT users_email_key UNIQUE (email),
  CONSTRAINT users_pkey PRIMARY KEY (id),
  CONSTRAINT users_username_key UNIQUE (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE permissions (
  code varchar(50) PRIMARY KEY CHECK (trim(code) <> '')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE access_token_permissions (
  token_id char(36) NOT NULL REFERENCES access_tokens(id) ON DELETE CASCADE,
  permission_code varchar(50) NOT NULL REFERENCES permissions(code),
  PRIMARY KEY(token_id, permission_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE collaborator_permissions (
  collaborator_id integer NOT NULL REFERENCES collaborators(id) ON DELETE CASCADE,
  permission_code varchar(50) NOT NULL REFERENCES permissions(code),
  PRIMARY KEY(collaborator_id, permission_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE message_read_receipts (
  message_id integer PRIMARY KEY REFERENCES messages(id) ON DELETE CASCADE,
  read_at datetime(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE notification_read_receipts (
  notification_id integer PRIMARY KEY REFERENCES notifications(id) ON DELETE CASCADE,
  read_at datetime(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE access_tokens ADD CONSTRAINT access_tokens_created_by_fkey FOREIGN KEY (created_by) REFERENCES users(id);
ALTER TABLE access_tokens ADD CONSTRAINT access_tokens_repository_id_fkey FOREIGN KEY (repository_id) REFERENCES repositories(id) ON DELETE CASCADE;
ALTER TABLE activity_log ADD CONSTRAINT activity_log_file_id_fkey FOREIGN KEY (file_id) REFERENCES files(id) ON DELETE SET NULL;
ALTER TABLE activity_log ADD CONSTRAINT activity_log_issue_id_fkey FOREIGN KEY (issue_id) REFERENCES issues(id) ON DELETE SET NULL;
ALTER TABLE activity_log ADD CONSTRAINT activity_log_repository_id_fkey FOREIGN KEY (repository_id) REFERENCES repositories(id) ON DELETE CASCADE;
ALTER TABLE activity_log ADD CONSTRAINT activity_log_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE collaborators ADD CONSTRAINT collaborators_invited_by_fkey FOREIGN KEY (invited_by) REFERENCES users(id);
ALTER TABLE collaborators ADD CONSTRAINT collaborators_repository_id_fkey FOREIGN KEY (repository_id) REFERENCES repositories(id) ON DELETE CASCADE;
ALTER TABLE collaborators ADD CONSTRAINT collaborators_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE comments ADD CONSTRAINT comments_issue_id_fkey FOREIGN KEY (issue_id) REFERENCES issues(id) ON DELETE CASCADE;
ALTER TABLE comments ADD CONSTRAINT comments_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE conversations ADD CONSTRAINT conversations_user1_id_fkey FOREIGN KEY (user1_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE conversations ADD CONSTRAINT conversations_user2_id_fkey FOREIGN KEY (user2_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE files ADD CONSTRAINT files_repository_id_fkey FOREIGN KEY (repository_id) REFERENCES repositories(id) ON DELETE CASCADE;
ALTER TABLE follows ADD CONSTRAINT follows_follower_id_fkey FOREIGN KEY (follower_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE follows ADD CONSTRAINT follows_following_id_fkey FOREIGN KEY (following_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE forks ADD CONSTRAINT forks_forked_by_fkey FOREIGN KEY (forked_by) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE forks ADD CONSTRAINT forks_forked_repo_id_fkey FOREIGN KEY (forked_repo_id) REFERENCES repositories(id) ON DELETE CASCADE;
ALTER TABLE forks ADD CONSTRAINT forks_original_repo_id_fkey FOREIGN KEY (original_repo_id) REFERENCES repositories(id) ON DELETE CASCADE;
ALTER TABLE forum_comments ADD CONSTRAINT forum_comments_author_id_fkey FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE forum_comments ADD CONSTRAINT forum_comments_thread_id_fkey FOREIGN KEY (thread_id) REFERENCES forum_threads(id) ON DELETE CASCADE;
ALTER TABLE forum_threads ADD CONSTRAINT forum_threads_author_id_fkey FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE invoices ADD CONSTRAINT invoices_transaction_id_fkey FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE;
ALTER TABLE issues ADD CONSTRAINT issues_assigned_to_fkey FOREIGN KEY (assigned_to) REFERENCES users(id);
ALTER TABLE issues ADD CONSTRAINT issues_closed_by_fkey FOREIGN KEY (closed_by) REFERENCES users(id);
ALTER TABLE issues ADD CONSTRAINT issues_created_by_fkey FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE issues ADD CONSTRAINT issues_repository_id_fkey FOREIGN KEY (repository_id) REFERENCES repositories(id) ON DELETE CASCADE;
ALTER TABLE messages ADD CONSTRAINT messages_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE;
ALTER TABLE messages ADD CONSTRAINT messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE notifications ADD CONSTRAINT notifications_related_issue_id_fkey FOREIGN KEY (related_issue_id) REFERENCES issues(id) ON DELETE CASCADE;
ALTER TABLE notifications ADD CONSTRAINT notifications_related_pr_id_fkey FOREIGN KEY (related_pr_id) REFERENCES pull_requests(id) ON DELETE CASCADE;
ALTER TABLE notifications ADD CONSTRAINT notifications_related_repository_id_fkey FOREIGN KEY (related_repository_id) REFERENCES repositories(id) ON DELETE CASCADE;
ALTER TABLE notifications ADD CONSTRAINT notifications_related_user_id_fkey FOREIGN KEY (related_user_id) REFERENCES users(id);
ALTER TABLE notifications ADD CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE payment_methods ADD CONSTRAINT payment_methods_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE pull_request_reviews ADD CONSTRAINT pull_request_reviews_pull_request_id_fkey FOREIGN KEY (pull_request_id) REFERENCES pull_requests(id) ON DELETE CASCADE;
ALTER TABLE pull_request_reviews ADD CONSTRAINT pull_request_reviews_reviewer_id_fkey FOREIGN KEY (reviewer_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE pull_requests ADD CONSTRAINT pull_requests_closed_by_fkey FOREIGN KEY (closed_by) REFERENCES users(id);
ALTER TABLE pull_requests ADD CONSTRAINT pull_requests_created_by_fkey FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE pull_requests ADD CONSTRAINT pull_requests_from_repo_id_fkey FOREIGN KEY (from_repo_id) REFERENCES repositories(id) ON DELETE CASCADE;
ALTER TABLE pull_requests ADD CONSTRAINT pull_requests_merged_by_fkey FOREIGN KEY (merged_by) REFERENCES users(id);
ALTER TABLE pull_requests ADD CONSTRAINT pull_requests_to_repo_id_fkey FOREIGN KEY (to_repo_id) REFERENCES repositories(id) ON DELETE CASCADE;
ALTER TABLE repositories ADD CONSTRAINT repositories_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE repository_tags ADD CONSTRAINT repository_tags_repository_id_fkey FOREIGN KEY (repository_id) REFERENCES repositories(id) ON DELETE CASCADE;
ALTER TABLE repository_tags ADD CONSTRAINT repository_tags_tag_id_fkey FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE;
ALTER TABLE stars ADD CONSTRAINT stars_repository_id_fkey FOREIGN KEY (repository_id) REFERENCES repositories(id) ON DELETE CASCADE;
ALTER TABLE stars ADD CONSTRAINT stars_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE subscriptions ADD CONSTRAINT subscriptions_payment_method_id_fkey FOREIGN KEY (payment_method_id) REFERENCES payment_methods(id);
ALTER TABLE subscriptions ADD CONSTRAINT subscriptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE transactions ADD CONSTRAINT transactions_repository_id_fkey FOREIGN KEY (repository_id) REFERENCES repositories(id) ON DELETE CASCADE;
ALTER TABLE transactions ADD CONSTRAINT transactions_seller_id_fkey FOREIGN KEY (seller_id) REFERENCES users(id);
ALTER TABLE transactions ADD CONSTRAINT transactions_token_id_fkey FOREIGN KEY (token_id) REFERENCES access_tokens(id);
ALTER TABLE transactions ADD CONSTRAINT transactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE access_token_permissions ADD FOREIGN KEY(token_id) REFERENCES access_tokens(id) ON DELETE CASCADE, ADD FOREIGN KEY(permission_code) REFERENCES permissions(code);
ALTER TABLE collaborator_permissions ADD FOREIGN KEY(collaborator_id) REFERENCES collaborators(id) ON DELETE CASCADE, ADD FOREIGN KEY(permission_code) REFERENCES permissions(code);
ALTER TABLE message_read_receipts ADD FOREIGN KEY(message_id) REFERENCES messages(id) ON DELETE CASCADE;
ALTER TABLE notification_read_receipts ADD FOREIGN KEY(notification_id) REFERENCES notifications(id) ON DELETE CASCADE;
CREATE TABLE app_sessions(token_hash varchar(64) PRIMARY KEY,user_id integer NOT NULL,expires_at datetime(3) NOT NULL,FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,INDEX app_sessions_user_idx(user_id)) ENGINE=InnoDB;
CREATE TABLE app_migrations(version varchar(100) PRIMARY KEY,applied_at datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)) ENGINE=InnoDB;
INSERT INTO permissions(code) VALUES('view'),('edit'),('manage');
CREATE VIEW v_repositories AS SELECT r.*,(SELECT count(*) FROM stars s WHERE s.repository_id=r.id) AS stars_count,(SELECT count(*) FROM forks f WHERE f.original_repo_id=r.id) AS forks_count FROM repositories r;
CREATE VIEW v_conversations AS SELECT c.*,m.content AS last_message,m.created_at AS last_message_at FROM conversations c LEFT JOIN messages m ON m.id=(SELECT m2.id FROM messages m2 WHERE m2.conversation_id=c.id ORDER BY m2.created_at DESC,m2.id DESC LIMIT 1);
CREATE VIEW v_messages AS SELECT m.*,r.message_id IS NOT NULL AS is_read,r.read_at FROM messages m LEFT JOIN message_read_receipts r ON r.message_id=m.id;
CREATE VIEW v_notifications AS SELECT n.*,r.notification_id IS NOT NULL AS is_read,r.read_at FROM notifications n LEFT JOIN notification_read_receipts r ON r.notification_id=n.id;
CREATE VIEW v_invoices AS SELECT i.*,t.user_id,i.subtotal+i.igv AS total FROM invoices i JOIN transactions t ON t.id=i.transaction_id;
CREATE INDEX message_latest_idx ON messages(conversation_id,created_at,id);
CREATE TABLE audit_row_changes(id bigint NOT NULL AUTO_INCREMENT PRIMARY KEY,occurred_at datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),db_session_user varchar(255) NOT NULL,application_actor varchar(50),transaction_id varchar(64),table_schema varchar(64) NOT NULL,table_name varchar(64) NOT NULL,operation varchar(10) NOT NULL,old_row json,new_row json) ENGINE=InnoDB;
DELIMITER $$
CREATE TRIGGER protect_audit_update BEFORE UPDATE ON audit_row_changes FOR EACH ROW BEGIN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Auditoria historica: UPDATE prohibido'; END$$
CREATE TRIGGER protect_audit_delete BEFORE DELETE ON audit_row_changes FOR EACH ROW BEGIN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Auditoria historica: DELETE prohibido'; END$$
CREATE TRIGGER validate_sender_insert BEFORE INSERT ON messages FOR EACH ROW BEGIN
 IF NEW.conversation_id IS NULL OR NEW.sender_id IS NULL OR NOT EXISTS(SELECT 1 FROM conversations c WHERE c.id=NEW.conversation_id AND NEW.sender_id IN(c.user1_id,c.user2_id)) THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='El remitente no pertenece a la conversacion'; END IF;
END$$
CREATE TRIGGER validate_sender_update BEFORE UPDATE ON messages FOR EACH ROW BEGIN
 IF NEW.conversation_id IS NULL OR NEW.sender_id IS NULL OR NOT EXISTS(SELECT 1 FROM conversations c WHERE c.id=NEW.conversation_id AND NEW.sender_id IN(c.user1_id,c.user2_id)) THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='El remitente no pertenece a la conversacion'; END IF;
END$$
CREATE TRIGGER freeze_participants BEFORE UPDATE ON conversations FOR EACH ROW BEGIN
 IF NOT(NEW.user1_id <=> OLD.user1_id) OR NOT(NEW.user2_id <=> OLD.user2_id) THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Participantes inmutables: crear otra conversacion'; END IF;
END$$
CREATE TRIGGER audit_access_tokens_insert AFTER INSERT ON access_tokens FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'access_tokens','INSERT',NULL,JSON_OBJECT('id',NEW.`id`,'repository_id',NEW.`repository_id`,'created_by',NEW.`created_by`,'max_uses',NEW.`max_uses`,'uses_count',NEW.`uses_count`,'expires_at',NEW.`expires_at`,'is_revoked',NEW.`is_revoked`,'created_at',NEW.`created_at`,'last_used_at',NEW.`last_used_at`))$$
CREATE TRIGGER audit_access_tokens_update AFTER UPDATE ON access_tokens FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'access_tokens','UPDATE',JSON_OBJECT('id',OLD.`id`,'repository_id',OLD.`repository_id`,'created_by',OLD.`created_by`,'max_uses',OLD.`max_uses`,'uses_count',OLD.`uses_count`,'expires_at',OLD.`expires_at`,'is_revoked',OLD.`is_revoked`,'created_at',OLD.`created_at`,'last_used_at',OLD.`last_used_at`),JSON_OBJECT('id',NEW.`id`,'repository_id',NEW.`repository_id`,'created_by',NEW.`created_by`,'max_uses',NEW.`max_uses`,'uses_count',NEW.`uses_count`,'expires_at',NEW.`expires_at`,'is_revoked',NEW.`is_revoked`,'created_at',NEW.`created_at`,'last_used_at',NEW.`last_used_at`))$$
CREATE TRIGGER audit_access_tokens_delete AFTER DELETE ON access_tokens FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'access_tokens','DELETE',JSON_OBJECT('id',OLD.`id`,'repository_id',OLD.`repository_id`,'created_by',OLD.`created_by`,'max_uses',OLD.`max_uses`,'uses_count',OLD.`uses_count`,'expires_at',OLD.`expires_at`,'is_revoked',OLD.`is_revoked`,'created_at',OLD.`created_at`,'last_used_at',OLD.`last_used_at`),NULL)$$
CREATE TRIGGER audit_activity_log_insert AFTER INSERT ON activity_log FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'activity_log','INSERT',NULL,JSON_OBJECT('id',NEW.`id`,'user_id',NEW.`user_id`,'repository_id',NEW.`repository_id`,'file_id',NEW.`file_id`,'issue_id',NEW.`issue_id`,'action',NEW.`action`,'action_type',NEW.`action_type`,'details',NEW.`details`,'ip_address',NEW.`ip_address`,'user_agent',NEW.`user_agent`,'created_at',NEW.`created_at`))$$
CREATE TRIGGER audit_activity_log_update AFTER UPDATE ON activity_log FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'activity_log','UPDATE',JSON_OBJECT('id',OLD.`id`,'user_id',OLD.`user_id`,'repository_id',OLD.`repository_id`,'file_id',OLD.`file_id`,'issue_id',OLD.`issue_id`,'action',OLD.`action`,'action_type',OLD.`action_type`,'details',OLD.`details`,'ip_address',OLD.`ip_address`,'user_agent',OLD.`user_agent`,'created_at',OLD.`created_at`),JSON_OBJECT('id',NEW.`id`,'user_id',NEW.`user_id`,'repository_id',NEW.`repository_id`,'file_id',NEW.`file_id`,'issue_id',NEW.`issue_id`,'action',NEW.`action`,'action_type',NEW.`action_type`,'details',NEW.`details`,'ip_address',NEW.`ip_address`,'user_agent',NEW.`user_agent`,'created_at',NEW.`created_at`))$$
CREATE TRIGGER audit_activity_log_delete AFTER DELETE ON activity_log FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'activity_log','DELETE',JSON_OBJECT('id',OLD.`id`,'user_id',OLD.`user_id`,'repository_id',OLD.`repository_id`,'file_id',OLD.`file_id`,'issue_id',OLD.`issue_id`,'action',OLD.`action`,'action_type',OLD.`action_type`,'details',OLD.`details`,'ip_address',OLD.`ip_address`,'user_agent',OLD.`user_agent`,'created_at',OLD.`created_at`),NULL)$$
CREATE TRIGGER audit_collaborators_insert AFTER INSERT ON collaborators FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'collaborators','INSERT',NULL,JSON_OBJECT('id',NEW.`id`,'repository_id',NEW.`repository_id`,'user_id',NEW.`user_id`,'role',NEW.`role`,'invited_by',NEW.`invited_by`,'invited_at',NEW.`invited_at`,'accepted_at',NEW.`accepted_at`,'created_at',NEW.`created_at`))$$
CREATE TRIGGER audit_collaborators_update AFTER UPDATE ON collaborators FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'collaborators','UPDATE',JSON_OBJECT('id',OLD.`id`,'repository_id',OLD.`repository_id`,'user_id',OLD.`user_id`,'role',OLD.`role`,'invited_by',OLD.`invited_by`,'invited_at',OLD.`invited_at`,'accepted_at',OLD.`accepted_at`,'created_at',OLD.`created_at`),JSON_OBJECT('id',NEW.`id`,'repository_id',NEW.`repository_id`,'user_id',NEW.`user_id`,'role',NEW.`role`,'invited_by',NEW.`invited_by`,'invited_at',NEW.`invited_at`,'accepted_at',NEW.`accepted_at`,'created_at',NEW.`created_at`))$$
CREATE TRIGGER audit_collaborators_delete AFTER DELETE ON collaborators FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'collaborators','DELETE',JSON_OBJECT('id',OLD.`id`,'repository_id',OLD.`repository_id`,'user_id',OLD.`user_id`,'role',OLD.`role`,'invited_by',OLD.`invited_by`,'invited_at',OLD.`invited_at`,'accepted_at',OLD.`accepted_at`,'created_at',OLD.`created_at`),NULL)$$
CREATE TRIGGER touch_comments BEFORE UPDATE ON comments FOR EACH ROW SET NEW.updated_at=CURRENT_TIMESTAMP(3)$$
CREATE TRIGGER audit_comments_insert AFTER INSERT ON comments FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'comments','INSERT',NULL,JSON_OBJECT('id',NEW.`id`,'issue_id',NEW.`issue_id`,'user_id',NEW.`user_id`,'content',NEW.`content`,'created_at',NEW.`created_at`,'updated_at',NEW.`updated_at`))$$
CREATE TRIGGER audit_comments_update AFTER UPDATE ON comments FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'comments','UPDATE',JSON_OBJECT('id',OLD.`id`,'issue_id',OLD.`issue_id`,'user_id',OLD.`user_id`,'content',OLD.`content`,'created_at',OLD.`created_at`,'updated_at',OLD.`updated_at`),JSON_OBJECT('id',NEW.`id`,'issue_id',NEW.`issue_id`,'user_id',NEW.`user_id`,'content',NEW.`content`,'created_at',NEW.`created_at`,'updated_at',NEW.`updated_at`))$$
CREATE TRIGGER audit_comments_delete AFTER DELETE ON comments FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'comments','DELETE',JSON_OBJECT('id',OLD.`id`,'issue_id',OLD.`issue_id`,'user_id',OLD.`user_id`,'content',OLD.`content`,'created_at',OLD.`created_at`,'updated_at',OLD.`updated_at`),NULL)$$
CREATE TRIGGER audit_conversations_insert AFTER INSERT ON conversations FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'conversations','INSERT',NULL,JSON_OBJECT('id',NEW.`id`,'user1_id',NEW.`user1_id`,'user2_id',NEW.`user2_id`,'created_at',NEW.`created_at`))$$
CREATE TRIGGER audit_conversations_update AFTER UPDATE ON conversations FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'conversations','UPDATE',JSON_OBJECT('id',OLD.`id`,'user1_id',OLD.`user1_id`,'user2_id',OLD.`user2_id`,'created_at',OLD.`created_at`),JSON_OBJECT('id',NEW.`id`,'user1_id',NEW.`user1_id`,'user2_id',NEW.`user2_id`,'created_at',NEW.`created_at`))$$
CREATE TRIGGER audit_conversations_delete AFTER DELETE ON conversations FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'conversations','DELETE',JSON_OBJECT('id',OLD.`id`,'user1_id',OLD.`user1_id`,'user2_id',OLD.`user2_id`,'created_at',OLD.`created_at`),NULL)$$
CREATE TRIGGER touch_files BEFORE UPDATE ON files FOR EACH ROW SET NEW.updated_at=CURRENT_TIMESTAMP(3)$$
CREATE TRIGGER audit_files_insert AFTER INSERT ON files FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'files','INSERT',NULL,JSON_OBJECT('id',NEW.`id`,'repository_id',NEW.`repository_id`,'file_path',NEW.`file_path`,'file_name',NEW.`file_name`,'file_size',NEW.`file_size`,'content',NEW.`content`,'version',NEW.`version`,'created_at',NEW.`created_at`,'updated_at',NEW.`updated_at`))$$
CREATE TRIGGER audit_files_update AFTER UPDATE ON files FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'files','UPDATE',JSON_OBJECT('id',OLD.`id`,'repository_id',OLD.`repository_id`,'file_path',OLD.`file_path`,'file_name',OLD.`file_name`,'file_size',OLD.`file_size`,'content',OLD.`content`,'version',OLD.`version`,'created_at',OLD.`created_at`,'updated_at',OLD.`updated_at`),JSON_OBJECT('id',NEW.`id`,'repository_id',NEW.`repository_id`,'file_path',NEW.`file_path`,'file_name',NEW.`file_name`,'file_size',NEW.`file_size`,'content',NEW.`content`,'version',NEW.`version`,'created_at',NEW.`created_at`,'updated_at',NEW.`updated_at`))$$
CREATE TRIGGER audit_files_delete AFTER DELETE ON files FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'files','DELETE',JSON_OBJECT('id',OLD.`id`,'repository_id',OLD.`repository_id`,'file_path',OLD.`file_path`,'file_name',OLD.`file_name`,'file_size',OLD.`file_size`,'content',OLD.`content`,'version',OLD.`version`,'created_at',OLD.`created_at`,'updated_at',OLD.`updated_at`),NULL)$$
CREATE TRIGGER audit_follows_insert AFTER INSERT ON follows FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'follows','INSERT',NULL,JSON_OBJECT('id',NEW.`id`,'follower_id',NEW.`follower_id`,'following_id',NEW.`following_id`,'created_at',NEW.`created_at`))$$
CREATE TRIGGER audit_follows_update AFTER UPDATE ON follows FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'follows','UPDATE',JSON_OBJECT('id',OLD.`id`,'follower_id',OLD.`follower_id`,'following_id',OLD.`following_id`,'created_at',OLD.`created_at`),JSON_OBJECT('id',NEW.`id`,'follower_id',NEW.`follower_id`,'following_id',NEW.`following_id`,'created_at',NEW.`created_at`))$$
CREATE TRIGGER audit_follows_delete AFTER DELETE ON follows FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'follows','DELETE',JSON_OBJECT('id',OLD.`id`,'follower_id',OLD.`follower_id`,'following_id',OLD.`following_id`,'created_at',OLD.`created_at`),NULL)$$
CREATE TRIGGER audit_forks_insert AFTER INSERT ON forks FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'forks','INSERT',NULL,JSON_OBJECT('id',NEW.`id`,'original_repo_id',NEW.`original_repo_id`,'forked_repo_id',NEW.`forked_repo_id`,'forked_by',NEW.`forked_by`,'created_at',NEW.`created_at`,'last_synced_at',NEW.`last_synced_at`,'synced_commits',NEW.`synced_commits`))$$
CREATE TRIGGER audit_forks_update AFTER UPDATE ON forks FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'forks','UPDATE',JSON_OBJECT('id',OLD.`id`,'original_repo_id',OLD.`original_repo_id`,'forked_repo_id',OLD.`forked_repo_id`,'forked_by',OLD.`forked_by`,'created_at',OLD.`created_at`,'last_synced_at',OLD.`last_synced_at`,'synced_commits',OLD.`synced_commits`),JSON_OBJECT('id',NEW.`id`,'original_repo_id',NEW.`original_repo_id`,'forked_repo_id',NEW.`forked_repo_id`,'forked_by',NEW.`forked_by`,'created_at',NEW.`created_at`,'last_synced_at',NEW.`last_synced_at`,'synced_commits',NEW.`synced_commits`))$$
CREATE TRIGGER audit_forks_delete AFTER DELETE ON forks FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'forks','DELETE',JSON_OBJECT('id',OLD.`id`,'original_repo_id',OLD.`original_repo_id`,'forked_repo_id',OLD.`forked_repo_id`,'forked_by',OLD.`forked_by`,'created_at',OLD.`created_at`,'last_synced_at',OLD.`last_synced_at`,'synced_commits',OLD.`synced_commits`),NULL)$$
CREATE TRIGGER touch_forum_comments BEFORE UPDATE ON forum_comments FOR EACH ROW SET NEW.updated_at=CURRENT_TIMESTAMP(3)$$
CREATE TRIGGER audit_forum_comments_insert AFTER INSERT ON forum_comments FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'forum_comments','INSERT',NULL,JSON_OBJECT('id',NEW.`id`,'thread_id',NEW.`thread_id`,'author_id',NEW.`author_id`,'content',NEW.`content`,'created_at',NEW.`created_at`,'updated_at',NEW.`updated_at`))$$
CREATE TRIGGER audit_forum_comments_update AFTER UPDATE ON forum_comments FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'forum_comments','UPDATE',JSON_OBJECT('id',OLD.`id`,'thread_id',OLD.`thread_id`,'author_id',OLD.`author_id`,'content',OLD.`content`,'created_at',OLD.`created_at`,'updated_at',OLD.`updated_at`),JSON_OBJECT('id',NEW.`id`,'thread_id',NEW.`thread_id`,'author_id',NEW.`author_id`,'content',NEW.`content`,'created_at',NEW.`created_at`,'updated_at',NEW.`updated_at`))$$
CREATE TRIGGER audit_forum_comments_delete AFTER DELETE ON forum_comments FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'forum_comments','DELETE',JSON_OBJECT('id',OLD.`id`,'thread_id',OLD.`thread_id`,'author_id',OLD.`author_id`,'content',OLD.`content`,'created_at',OLD.`created_at`,'updated_at',OLD.`updated_at`),NULL)$$
CREATE TRIGGER touch_forum_threads BEFORE UPDATE ON forum_threads FOR EACH ROW SET NEW.updated_at=CURRENT_TIMESTAMP(3)$$
CREATE TRIGGER audit_forum_threads_insert AFTER INSERT ON forum_threads FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'forum_threads','INSERT',NULL,JSON_OBJECT('id',NEW.`id`,'title',NEW.`title`,'content',NEW.`content`,'author_id',NEW.`author_id`,'category',NEW.`category`,'views',NEW.`views`,'is_pinned',NEW.`is_pinned`,'is_locked',NEW.`is_locked`,'created_at',NEW.`created_at`,'updated_at',NEW.`updated_at`))$$
CREATE TRIGGER audit_forum_threads_update AFTER UPDATE ON forum_threads FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'forum_threads','UPDATE',JSON_OBJECT('id',OLD.`id`,'title',OLD.`title`,'content',OLD.`content`,'author_id',OLD.`author_id`,'category',OLD.`category`,'views',OLD.`views`,'is_pinned',OLD.`is_pinned`,'is_locked',OLD.`is_locked`,'created_at',OLD.`created_at`,'updated_at',OLD.`updated_at`),JSON_OBJECT('id',NEW.`id`,'title',NEW.`title`,'content',NEW.`content`,'author_id',NEW.`author_id`,'category',NEW.`category`,'views',NEW.`views`,'is_pinned',NEW.`is_pinned`,'is_locked',NEW.`is_locked`,'created_at',NEW.`created_at`,'updated_at',NEW.`updated_at`))$$
CREATE TRIGGER audit_forum_threads_delete AFTER DELETE ON forum_threads FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'forum_threads','DELETE',JSON_OBJECT('id',OLD.`id`,'title',OLD.`title`,'content',OLD.`content`,'author_id',OLD.`author_id`,'category',OLD.`category`,'views',OLD.`views`,'is_pinned',OLD.`is_pinned`,'is_locked',OLD.`is_locked`,'created_at',OLD.`created_at`,'updated_at',OLD.`updated_at`),NULL)$$
CREATE TRIGGER audit_invoices_insert AFTER INSERT ON invoices FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'invoices','INSERT',NULL,JSON_OBJECT('id',NEW.`id`,'transaction_id',NEW.`transaction_id`,'invoice_type',NEW.`invoice_type`,'buyer_name',NEW.`buyer_name`,'buyer_document_type',NEW.`buyer_document_type`,'buyer_document_number',NEW.`buyer_document_number`,'buyer_address',NEW.`buyer_address`,'buyer_email',NEW.`buyer_email`,'buyer_phone',NEW.`buyer_phone`,'invoice_number',NEW.`invoice_number`,'series',NEW.`series`,'correlative',NEW.`correlative`,'subtotal',NEW.`subtotal`,'igv',NEW.`igv`,'status',NEW.`status`,'pdf_url',NEW.`pdf_url`,'xml_url',NEW.`xml_url`,'created_at',NEW.`created_at`,'cancelled_at',NEW.`cancelled_at`))$$
CREATE TRIGGER audit_invoices_update AFTER UPDATE ON invoices FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'invoices','UPDATE',JSON_OBJECT('id',OLD.`id`,'transaction_id',OLD.`transaction_id`,'invoice_type',OLD.`invoice_type`,'buyer_name',OLD.`buyer_name`,'buyer_document_type',OLD.`buyer_document_type`,'buyer_document_number',OLD.`buyer_document_number`,'buyer_address',OLD.`buyer_address`,'buyer_email',OLD.`buyer_email`,'buyer_phone',OLD.`buyer_phone`,'invoice_number',OLD.`invoice_number`,'series',OLD.`series`,'correlative',OLD.`correlative`,'subtotal',OLD.`subtotal`,'igv',OLD.`igv`,'status',OLD.`status`,'pdf_url',OLD.`pdf_url`,'xml_url',OLD.`xml_url`,'created_at',OLD.`created_at`,'cancelled_at',OLD.`cancelled_at`),JSON_OBJECT('id',NEW.`id`,'transaction_id',NEW.`transaction_id`,'invoice_type',NEW.`invoice_type`,'buyer_name',NEW.`buyer_name`,'buyer_document_type',NEW.`buyer_document_type`,'buyer_document_number',NEW.`buyer_document_number`,'buyer_address',NEW.`buyer_address`,'buyer_email',NEW.`buyer_email`,'buyer_phone',NEW.`buyer_phone`,'invoice_number',NEW.`invoice_number`,'series',NEW.`series`,'correlative',NEW.`correlative`,'subtotal',NEW.`subtotal`,'igv',NEW.`igv`,'status',NEW.`status`,'pdf_url',NEW.`pdf_url`,'xml_url',NEW.`xml_url`,'created_at',NEW.`created_at`,'cancelled_at',NEW.`cancelled_at`))$$
CREATE TRIGGER audit_invoices_delete AFTER DELETE ON invoices FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'invoices','DELETE',JSON_OBJECT('id',OLD.`id`,'transaction_id',OLD.`transaction_id`,'invoice_type',OLD.`invoice_type`,'buyer_name',OLD.`buyer_name`,'buyer_document_type',OLD.`buyer_document_type`,'buyer_document_number',OLD.`buyer_document_number`,'buyer_address',OLD.`buyer_address`,'buyer_email',OLD.`buyer_email`,'buyer_phone',OLD.`buyer_phone`,'invoice_number',OLD.`invoice_number`,'series',OLD.`series`,'correlative',OLD.`correlative`,'subtotal',OLD.`subtotal`,'igv',OLD.`igv`,'status',OLD.`status`,'pdf_url',OLD.`pdf_url`,'xml_url',OLD.`xml_url`,'created_at',OLD.`created_at`,'cancelled_at',OLD.`cancelled_at`),NULL)$$
CREATE TRIGGER audit_issues_insert AFTER INSERT ON issues FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'issues','INSERT',NULL,JSON_OBJECT('id',NEW.`id`,'repository_id',NEW.`repository_id`,'title',NEW.`title`,'description',NEW.`description`,'status',NEW.`status`,'priority',NEW.`priority`,'created_by',NEW.`created_by`,'assigned_to',NEW.`assigned_to`,'created_at',NEW.`created_at`,'closed_at',NEW.`closed_at`,'closed_by',NEW.`closed_by`))$$
CREATE TRIGGER audit_issues_update AFTER UPDATE ON issues FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'issues','UPDATE',JSON_OBJECT('id',OLD.`id`,'repository_id',OLD.`repository_id`,'title',OLD.`title`,'description',OLD.`description`,'status',OLD.`status`,'priority',OLD.`priority`,'created_by',OLD.`created_by`,'assigned_to',OLD.`assigned_to`,'created_at',OLD.`created_at`,'closed_at',OLD.`closed_at`,'closed_by',OLD.`closed_by`),JSON_OBJECT('id',NEW.`id`,'repository_id',NEW.`repository_id`,'title',NEW.`title`,'description',NEW.`description`,'status',NEW.`status`,'priority',NEW.`priority`,'created_by',NEW.`created_by`,'assigned_to',NEW.`assigned_to`,'created_at',NEW.`created_at`,'closed_at',NEW.`closed_at`,'closed_by',NEW.`closed_by`))$$
CREATE TRIGGER audit_issues_delete AFTER DELETE ON issues FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'issues','DELETE',JSON_OBJECT('id',OLD.`id`,'repository_id',OLD.`repository_id`,'title',OLD.`title`,'description',OLD.`description`,'status',OLD.`status`,'priority',OLD.`priority`,'created_by',OLD.`created_by`,'assigned_to',OLD.`assigned_to`,'created_at',OLD.`created_at`,'closed_at',OLD.`closed_at`,'closed_by',OLD.`closed_by`),NULL)$$
CREATE TRIGGER audit_messages_insert AFTER INSERT ON messages FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'messages','INSERT',NULL,JSON_OBJECT('id',NEW.`id`,'conversation_id',NEW.`conversation_id`,'sender_id',NEW.`sender_id`,'content',NEW.`content`,'created_at',NEW.`created_at`))$$
CREATE TRIGGER audit_messages_update AFTER UPDATE ON messages FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'messages','UPDATE',JSON_OBJECT('id',OLD.`id`,'conversation_id',OLD.`conversation_id`,'sender_id',OLD.`sender_id`,'content',OLD.`content`,'created_at',OLD.`created_at`),JSON_OBJECT('id',NEW.`id`,'conversation_id',NEW.`conversation_id`,'sender_id',NEW.`sender_id`,'content',NEW.`content`,'created_at',NEW.`created_at`))$$
CREATE TRIGGER audit_messages_delete AFTER DELETE ON messages FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'messages','DELETE',JSON_OBJECT('id',OLD.`id`,'conversation_id',OLD.`conversation_id`,'sender_id',OLD.`sender_id`,'content',OLD.`content`,'created_at',OLD.`created_at`),NULL)$$
CREATE TRIGGER audit_notifications_insert AFTER INSERT ON notifications FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'notifications','INSERT',NULL,JSON_OBJECT('id',NEW.`id`,'user_id',NEW.`user_id`,'type',NEW.`type`,'title',NEW.`title`,'message',NEW.`message`,'related_user_id',NEW.`related_user_id`,'related_repository_id',NEW.`related_repository_id`,'related_issue_id',NEW.`related_issue_id`,'link',NEW.`link`,'created_at',NEW.`created_at`,'related_pr_id',NEW.`related_pr_id`))$$
CREATE TRIGGER audit_notifications_update AFTER UPDATE ON notifications FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'notifications','UPDATE',JSON_OBJECT('id',OLD.`id`,'user_id',OLD.`user_id`,'type',OLD.`type`,'title',OLD.`title`,'message',OLD.`message`,'related_user_id',OLD.`related_user_id`,'related_repository_id',OLD.`related_repository_id`,'related_issue_id',OLD.`related_issue_id`,'link',OLD.`link`,'created_at',OLD.`created_at`,'related_pr_id',OLD.`related_pr_id`),JSON_OBJECT('id',NEW.`id`,'user_id',NEW.`user_id`,'type',NEW.`type`,'title',NEW.`title`,'message',NEW.`message`,'related_user_id',NEW.`related_user_id`,'related_repository_id',NEW.`related_repository_id`,'related_issue_id',NEW.`related_issue_id`,'link',NEW.`link`,'created_at',NEW.`created_at`,'related_pr_id',NEW.`related_pr_id`))$$
CREATE TRIGGER audit_notifications_delete AFTER DELETE ON notifications FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'notifications','DELETE',JSON_OBJECT('id',OLD.`id`,'user_id',OLD.`user_id`,'type',OLD.`type`,'title',OLD.`title`,'message',OLD.`message`,'related_user_id',OLD.`related_user_id`,'related_repository_id',OLD.`related_repository_id`,'related_issue_id',OLD.`related_issue_id`,'link',OLD.`link`,'created_at',OLD.`created_at`,'related_pr_id',OLD.`related_pr_id`),NULL)$$
CREATE TRIGGER audit_payment_methods_insert AFTER INSERT ON payment_methods FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'payment_methods','INSERT',NULL,JSON_OBJECT('id',NEW.`id`,'user_id',NEW.`user_id`,'card_last_four',NEW.`card_last_four`,'card_brand',NEW.`card_brand`,'card_holder_name',NEW.`card_holder_name`,'card_expiry_month',NEW.`card_expiry_month`,'card_expiry_year',NEW.`card_expiry_year`,'gateway_customer_id',NEW.`gateway_customer_id`,'is_default',NEW.`is_default`,'is_active',NEW.`is_active`,'created_at',NEW.`created_at`,'expires_at',NEW.`expires_at`))$$
CREATE TRIGGER audit_payment_methods_update AFTER UPDATE ON payment_methods FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'payment_methods','UPDATE',JSON_OBJECT('id',OLD.`id`,'user_id',OLD.`user_id`,'card_last_four',OLD.`card_last_four`,'card_brand',OLD.`card_brand`,'card_holder_name',OLD.`card_holder_name`,'card_expiry_month',OLD.`card_expiry_month`,'card_expiry_year',OLD.`card_expiry_year`,'gateway_customer_id',OLD.`gateway_customer_id`,'is_default',OLD.`is_default`,'is_active',OLD.`is_active`,'created_at',OLD.`created_at`,'expires_at',OLD.`expires_at`),JSON_OBJECT('id',NEW.`id`,'user_id',NEW.`user_id`,'card_last_four',NEW.`card_last_four`,'card_brand',NEW.`card_brand`,'card_holder_name',NEW.`card_holder_name`,'card_expiry_month',NEW.`card_expiry_month`,'card_expiry_year',NEW.`card_expiry_year`,'gateway_customer_id',NEW.`gateway_customer_id`,'is_default',NEW.`is_default`,'is_active',NEW.`is_active`,'created_at',NEW.`created_at`,'expires_at',NEW.`expires_at`))$$
CREATE TRIGGER audit_payment_methods_delete AFTER DELETE ON payment_methods FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'payment_methods','DELETE',JSON_OBJECT('id',OLD.`id`,'user_id',OLD.`user_id`,'card_last_four',OLD.`card_last_four`,'card_brand',OLD.`card_brand`,'card_holder_name',OLD.`card_holder_name`,'card_expiry_month',OLD.`card_expiry_month`,'card_expiry_year',OLD.`card_expiry_year`,'gateway_customer_id',OLD.`gateway_customer_id`,'is_default',OLD.`is_default`,'is_active',OLD.`is_active`,'created_at',OLD.`created_at`,'expires_at',OLD.`expires_at`),NULL)$$
CREATE TRIGGER touch_pull_request_reviews BEFORE UPDATE ON pull_request_reviews FOR EACH ROW SET NEW.updated_at=CURRENT_TIMESTAMP(3)$$
CREATE TRIGGER audit_pull_request_reviews_insert AFTER INSERT ON pull_request_reviews FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'pull_request_reviews','INSERT',NULL,JSON_OBJECT('id',NEW.`id`,'pull_request_id',NEW.`pull_request_id`,'reviewer_id',NEW.`reviewer_id`,'status',NEW.`status`,'comment',NEW.`comment`,'created_at',NEW.`created_at`,'updated_at',NEW.`updated_at`))$$
CREATE TRIGGER audit_pull_request_reviews_update AFTER UPDATE ON pull_request_reviews FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'pull_request_reviews','UPDATE',JSON_OBJECT('id',OLD.`id`,'pull_request_id',OLD.`pull_request_id`,'reviewer_id',OLD.`reviewer_id`,'status',OLD.`status`,'comment',OLD.`comment`,'created_at',OLD.`created_at`,'updated_at',OLD.`updated_at`),JSON_OBJECT('id',NEW.`id`,'pull_request_id',NEW.`pull_request_id`,'reviewer_id',NEW.`reviewer_id`,'status',NEW.`status`,'comment',NEW.`comment`,'created_at',NEW.`created_at`,'updated_at',NEW.`updated_at`))$$
CREATE TRIGGER audit_pull_request_reviews_delete AFTER DELETE ON pull_request_reviews FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'pull_request_reviews','DELETE',JSON_OBJECT('id',OLD.`id`,'pull_request_id',OLD.`pull_request_id`,'reviewer_id',OLD.`reviewer_id`,'status',OLD.`status`,'comment',OLD.`comment`,'created_at',OLD.`created_at`,'updated_at',OLD.`updated_at`),NULL)$$
CREATE TRIGGER audit_pull_requests_insert AFTER INSERT ON pull_requests FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'pull_requests','INSERT',NULL,JSON_OBJECT('id',NEW.`id`,'title',NEW.`title`,'description',NEW.`description`,'from_repo_id',NEW.`from_repo_id`,'to_repo_id',NEW.`to_repo_id`,'from_branch',NEW.`from_branch`,'to_branch',NEW.`to_branch`,'status',NEW.`status`,'created_by',NEW.`created_by`,'created_at',NEW.`created_at`,'merged_by',NEW.`merged_by`,'merged_at',NEW.`merged_at`,'closed_by',NEW.`closed_by`,'closed_at',NEW.`closed_at`))$$
CREATE TRIGGER audit_pull_requests_update AFTER UPDATE ON pull_requests FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'pull_requests','UPDATE',JSON_OBJECT('id',OLD.`id`,'title',OLD.`title`,'description',OLD.`description`,'from_repo_id',OLD.`from_repo_id`,'to_repo_id',OLD.`to_repo_id`,'from_branch',OLD.`from_branch`,'to_branch',OLD.`to_branch`,'status',OLD.`status`,'created_by',OLD.`created_by`,'created_at',OLD.`created_at`,'merged_by',OLD.`merged_by`,'merged_at',OLD.`merged_at`,'closed_by',OLD.`closed_by`,'closed_at',OLD.`closed_at`),JSON_OBJECT('id',NEW.`id`,'title',NEW.`title`,'description',NEW.`description`,'from_repo_id',NEW.`from_repo_id`,'to_repo_id',NEW.`to_repo_id`,'from_branch',NEW.`from_branch`,'to_branch',NEW.`to_branch`,'status',NEW.`status`,'created_by',NEW.`created_by`,'created_at',NEW.`created_at`,'merged_by',NEW.`merged_by`,'merged_at',NEW.`merged_at`,'closed_by',NEW.`closed_by`,'closed_at',NEW.`closed_at`))$$
CREATE TRIGGER audit_pull_requests_delete AFTER DELETE ON pull_requests FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'pull_requests','DELETE',JSON_OBJECT('id',OLD.`id`,'title',OLD.`title`,'description',OLD.`description`,'from_repo_id',OLD.`from_repo_id`,'to_repo_id',OLD.`to_repo_id`,'from_branch',OLD.`from_branch`,'to_branch',OLD.`to_branch`,'status',OLD.`status`,'created_by',OLD.`created_by`,'created_at',OLD.`created_at`,'merged_by',OLD.`merged_by`,'merged_at',OLD.`merged_at`,'closed_by',OLD.`closed_by`,'closed_at',OLD.`closed_at`),NULL)$$
CREATE TRIGGER audit_repositories_insert AFTER INSERT ON repositories FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'repositories','INSERT',NULL,JSON_OBJECT('id',NEW.`id`,'name',NEW.`name`,'description',NEW.`description`,'repo_type',NEW.`repo_type`,'visibility',NEW.`visibility`,'owner_id',NEW.`owner_id`,'created_at',NEW.`created_at`))$$
CREATE TRIGGER audit_repositories_update AFTER UPDATE ON repositories FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'repositories','UPDATE',JSON_OBJECT('id',OLD.`id`,'name',OLD.`name`,'description',OLD.`description`,'repo_type',OLD.`repo_type`,'visibility',OLD.`visibility`,'owner_id',OLD.`owner_id`,'created_at',OLD.`created_at`),JSON_OBJECT('id',NEW.`id`,'name',NEW.`name`,'description',NEW.`description`,'repo_type',NEW.`repo_type`,'visibility',NEW.`visibility`,'owner_id',NEW.`owner_id`,'created_at',NEW.`created_at`))$$
CREATE TRIGGER audit_repositories_delete AFTER DELETE ON repositories FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'repositories','DELETE',JSON_OBJECT('id',OLD.`id`,'name',OLD.`name`,'description',OLD.`description`,'repo_type',OLD.`repo_type`,'visibility',OLD.`visibility`,'owner_id',OLD.`owner_id`,'created_at',OLD.`created_at`),NULL)$$
CREATE TRIGGER audit_repository_tags_insert AFTER INSERT ON repository_tags FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'repository_tags','INSERT',NULL,JSON_OBJECT('id',NEW.`id`,'repository_id',NEW.`repository_id`,'tag_id',NEW.`tag_id`,'created_at',NEW.`created_at`))$$
CREATE TRIGGER audit_repository_tags_update AFTER UPDATE ON repository_tags FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'repository_tags','UPDATE',JSON_OBJECT('id',OLD.`id`,'repository_id',OLD.`repository_id`,'tag_id',OLD.`tag_id`,'created_at',OLD.`created_at`),JSON_OBJECT('id',NEW.`id`,'repository_id',NEW.`repository_id`,'tag_id',NEW.`tag_id`,'created_at',NEW.`created_at`))$$
CREATE TRIGGER audit_repository_tags_delete AFTER DELETE ON repository_tags FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'repository_tags','DELETE',JSON_OBJECT('id',OLD.`id`,'repository_id',OLD.`repository_id`,'tag_id',OLD.`tag_id`,'created_at',OLD.`created_at`),NULL)$$
CREATE TRIGGER audit_stars_insert AFTER INSERT ON stars FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'stars','INSERT',NULL,JSON_OBJECT('user_id',NEW.`user_id`,'repository_id',NEW.`repository_id`,'created_at',NEW.`created_at`))$$
CREATE TRIGGER audit_stars_update AFTER UPDATE ON stars FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'stars','UPDATE',JSON_OBJECT('user_id',OLD.`user_id`,'repository_id',OLD.`repository_id`,'created_at',OLD.`created_at`),JSON_OBJECT('user_id',NEW.`user_id`,'repository_id',NEW.`repository_id`,'created_at',NEW.`created_at`))$$
CREATE TRIGGER audit_stars_delete AFTER DELETE ON stars FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'stars','DELETE',JSON_OBJECT('user_id',OLD.`user_id`,'repository_id',OLD.`repository_id`,'created_at',OLD.`created_at`),NULL)$$
CREATE TRIGGER audit_subscriptions_insert AFTER INSERT ON subscriptions FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'subscriptions','INSERT',NULL,JSON_OBJECT('id',NEW.`id`,'user_id',NEW.`user_id`,'plan_type',NEW.`plan_type`,'amount',NEW.`amount`,'billing_period',NEW.`billing_period`,'gateway_subscription_id',NEW.`gateway_subscription_id`,'payment_method_id',NEW.`payment_method_id`,'current_period_start',NEW.`current_period_start`,'current_period_end',NEW.`current_period_end`,'created_at',NEW.`created_at`,'cancelled_at',NEW.`cancelled_at`,'status',NEW.`status`))$$
CREATE TRIGGER audit_subscriptions_update AFTER UPDATE ON subscriptions FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'subscriptions','UPDATE',JSON_OBJECT('id',OLD.`id`,'user_id',OLD.`user_id`,'plan_type',OLD.`plan_type`,'amount',OLD.`amount`,'billing_period',OLD.`billing_period`,'gateway_subscription_id',OLD.`gateway_subscription_id`,'payment_method_id',OLD.`payment_method_id`,'current_period_start',OLD.`current_period_start`,'current_period_end',OLD.`current_period_end`,'created_at',OLD.`created_at`,'cancelled_at',OLD.`cancelled_at`,'status',OLD.`status`),JSON_OBJECT('id',NEW.`id`,'user_id',NEW.`user_id`,'plan_type',NEW.`plan_type`,'amount',NEW.`amount`,'billing_period',NEW.`billing_period`,'gateway_subscription_id',NEW.`gateway_subscription_id`,'payment_method_id',NEW.`payment_method_id`,'current_period_start',NEW.`current_period_start`,'current_period_end',NEW.`current_period_end`,'created_at',NEW.`created_at`,'cancelled_at',NEW.`cancelled_at`,'status',NEW.`status`))$$
CREATE TRIGGER audit_subscriptions_delete AFTER DELETE ON subscriptions FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'subscriptions','DELETE',JSON_OBJECT('id',OLD.`id`,'user_id',OLD.`user_id`,'plan_type',OLD.`plan_type`,'amount',OLD.`amount`,'billing_period',OLD.`billing_period`,'gateway_subscription_id',OLD.`gateway_subscription_id`,'payment_method_id',OLD.`payment_method_id`,'current_period_start',OLD.`current_period_start`,'current_period_end',OLD.`current_period_end`,'created_at',OLD.`created_at`,'cancelled_at',OLD.`cancelled_at`,'status',OLD.`status`),NULL)$$
CREATE TRIGGER audit_tags_insert AFTER INSERT ON tags FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'tags','INSERT',NULL,JSON_OBJECT('id',NEW.`id`,'name',NEW.`name`,'color',NEW.`color`,'created_at',NEW.`created_at`))$$
CREATE TRIGGER audit_tags_update AFTER UPDATE ON tags FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'tags','UPDATE',JSON_OBJECT('id',OLD.`id`,'name',OLD.`name`,'color',OLD.`color`,'created_at',OLD.`created_at`),JSON_OBJECT('id',NEW.`id`,'name',NEW.`name`,'color',NEW.`color`,'created_at',NEW.`created_at`))$$
CREATE TRIGGER audit_tags_delete AFTER DELETE ON tags FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'tags','DELETE',JSON_OBJECT('id',OLD.`id`,'name',OLD.`name`,'color',OLD.`color`,'created_at',OLD.`created_at`),NULL)$$
CREATE TRIGGER audit_transactions_insert AFTER INSERT ON transactions FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'transactions','INSERT',NULL,JSON_OBJECT('id',NEW.`id`,'user_id',NEW.`user_id`,'repository_id',NEW.`repository_id`,'token_id',NEW.`token_id`,'amount',NEW.`amount`,'currency',NEW.`currency`,'payment_method',NEW.`payment_method`,'status',NEW.`status`,'gateway_transaction_id',NEW.`gateway_transaction_id`,'seller_id',NEW.`seller_id`,'created_at',NEW.`created_at`,'completed_at',NEW.`completed_at`))$$
CREATE TRIGGER audit_transactions_update AFTER UPDATE ON transactions FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'transactions','UPDATE',JSON_OBJECT('id',OLD.`id`,'user_id',OLD.`user_id`,'repository_id',OLD.`repository_id`,'token_id',OLD.`token_id`,'amount',OLD.`amount`,'currency',OLD.`currency`,'payment_method',OLD.`payment_method`,'status',OLD.`status`,'gateway_transaction_id',OLD.`gateway_transaction_id`,'seller_id',OLD.`seller_id`,'created_at',OLD.`created_at`,'completed_at',OLD.`completed_at`),JSON_OBJECT('id',NEW.`id`,'user_id',NEW.`user_id`,'repository_id',NEW.`repository_id`,'token_id',NEW.`token_id`,'amount',NEW.`amount`,'currency',NEW.`currency`,'payment_method',NEW.`payment_method`,'status',NEW.`status`,'gateway_transaction_id',NEW.`gateway_transaction_id`,'seller_id',NEW.`seller_id`,'created_at',NEW.`created_at`,'completed_at',NEW.`completed_at`))$$
CREATE TRIGGER audit_transactions_delete AFTER DELETE ON transactions FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'transactions','DELETE',JSON_OBJECT('id',OLD.`id`,'user_id',OLD.`user_id`,'repository_id',OLD.`repository_id`,'token_id',OLD.`token_id`,'amount',OLD.`amount`,'currency',OLD.`currency`,'payment_method',OLD.`payment_method`,'status',OLD.`status`,'gateway_transaction_id',OLD.`gateway_transaction_id`,'seller_id',OLD.`seller_id`,'created_at',OLD.`created_at`,'completed_at',OLD.`completed_at`),NULL)$$
CREATE TRIGGER audit_users_insert AFTER INSERT ON users FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'users','INSERT',NULL,JSON_OBJECT('id',NEW.`id`,'username',NEW.`username`,'email',NEW.`email`,'avatar_url',NEW.`avatar_url`,'bio',NEW.`bio`,'created_at',NEW.`created_at`))$$
CREATE TRIGGER audit_users_update AFTER UPDATE ON users FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'users','UPDATE',JSON_OBJECT('id',OLD.`id`,'username',OLD.`username`,'email',OLD.`email`,'avatar_url',OLD.`avatar_url`,'bio',OLD.`bio`,'created_at',OLD.`created_at`),JSON_OBJECT('id',NEW.`id`,'username',NEW.`username`,'email',NEW.`email`,'avatar_url',NEW.`avatar_url`,'bio',NEW.`bio`,'created_at',NEW.`created_at`))$$
CREATE TRIGGER audit_users_delete AFTER DELETE ON users FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'users','DELETE',JSON_OBJECT('id',OLD.`id`,'username',OLD.`username`,'email',OLD.`email`,'avatar_url',OLD.`avatar_url`,'bio',OLD.`bio`,'created_at',OLD.`created_at`),NULL)$$
CREATE TRIGGER audit_permissions_insert AFTER INSERT ON permissions FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'permissions','INSERT',NULL,JSON_OBJECT('code',NEW.`code`))$$
CREATE TRIGGER audit_permissions_update AFTER UPDATE ON permissions FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'permissions','UPDATE',JSON_OBJECT('code',OLD.`code`),JSON_OBJECT('code',NEW.`code`))$$
CREATE TRIGGER audit_permissions_delete AFTER DELETE ON permissions FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'permissions','DELETE',JSON_OBJECT('code',OLD.`code`),NULL)$$
CREATE TRIGGER audit_access_token_permissions_insert AFTER INSERT ON access_token_permissions FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'access_token_permissions','INSERT',NULL,JSON_OBJECT('token_id',NEW.`token_id`,'permission_code',NEW.`permission_code`))$$
CREATE TRIGGER audit_access_token_permissions_update AFTER UPDATE ON access_token_permissions FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'access_token_permissions','UPDATE',JSON_OBJECT('token_id',OLD.`token_id`,'permission_code',OLD.`permission_code`),JSON_OBJECT('token_id',NEW.`token_id`,'permission_code',NEW.`permission_code`))$$
CREATE TRIGGER audit_access_token_permissions_delete AFTER DELETE ON access_token_permissions FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'access_token_permissions','DELETE',JSON_OBJECT('token_id',OLD.`token_id`,'permission_code',OLD.`permission_code`),NULL)$$
CREATE TRIGGER audit_collaborator_permissions_insert AFTER INSERT ON collaborator_permissions FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'collaborator_permissions','INSERT',NULL,JSON_OBJECT('collaborator_id',NEW.`collaborator_id`,'permission_code',NEW.`permission_code`))$$
CREATE TRIGGER audit_collaborator_permissions_update AFTER UPDATE ON collaborator_permissions FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'collaborator_permissions','UPDATE',JSON_OBJECT('collaborator_id',OLD.`collaborator_id`,'permission_code',OLD.`permission_code`),JSON_OBJECT('collaborator_id',NEW.`collaborator_id`,'permission_code',NEW.`permission_code`))$$
CREATE TRIGGER audit_collaborator_permissions_delete AFTER DELETE ON collaborator_permissions FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'collaborator_permissions','DELETE',JSON_OBJECT('collaborator_id',OLD.`collaborator_id`,'permission_code',OLD.`permission_code`),NULL)$$
CREATE TRIGGER audit_message_read_receipts_insert AFTER INSERT ON message_read_receipts FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'message_read_receipts','INSERT',NULL,JSON_OBJECT('message_id',NEW.`message_id`,'read_at',NEW.`read_at`))$$
CREATE TRIGGER audit_message_read_receipts_update AFTER UPDATE ON message_read_receipts FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'message_read_receipts','UPDATE',JSON_OBJECT('message_id',OLD.`message_id`,'read_at',OLD.`read_at`),JSON_OBJECT('message_id',NEW.`message_id`,'read_at',NEW.`read_at`))$$
CREATE TRIGGER audit_message_read_receipts_delete AFTER DELETE ON message_read_receipts FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'message_read_receipts','DELETE',JSON_OBJECT('message_id',OLD.`message_id`,'read_at',OLD.`read_at`),NULL)$$
CREATE TRIGGER audit_notification_read_receipts_insert AFTER INSERT ON notification_read_receipts FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'notification_read_receipts','INSERT',NULL,JSON_OBJECT('notification_id',NEW.`notification_id`,'read_at',NEW.`read_at`))$$
CREATE TRIGGER audit_notification_read_receipts_update AFTER UPDATE ON notification_read_receipts FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'notification_read_receipts','UPDATE',JSON_OBJECT('notification_id',OLD.`notification_id`,'read_at',OLD.`read_at`),JSON_OBJECT('notification_id',NEW.`notification_id`,'read_at',NEW.`read_at`))$$
CREATE TRIGGER audit_notification_read_receipts_delete AFTER DELETE ON notification_read_receipts FOR EACH ROW INSERT INTO audit_row_changes(db_session_user,application_actor,transaction_id,table_schema,table_name,operation,old_row,new_row) VALUES(USER(),@app_actor_id,@app_transaction_id,DATABASE(),'notification_read_receipts','DELETE',JSON_OBJECT('notification_id',OLD.`notification_id`,'read_at',OLD.`read_at`),NULL)$$
DELIMITER ;
CREATE TABLE IF NOT EXISTS user_stars (
  starrer_id integer NOT NULL,
  starred_user_id integer NOT NULL,
  created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT user_stars_pkey PRIMARY KEY (starrer_id, starred_user_id),
  CONSTRAINT user_stars_no_self CHECK (starrer_id <> starred_user_id),
  CONSTRAINT user_stars_starrer_fkey FOREIGN KEY (starrer_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT user_stars_starred_fkey FOREIGN KEY (starred_user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
INSERT INTO app_migrations(version) VALUES('xampp-1');

-- Datos ficticios de demostracion (password local: DevDB.local.2026!).
INSERT INTO users(id,username,email,password_hash,bio) VALUES
(1,'canegallidev','canegalli@devdb.test','scrypt:15f0538174ae66fe9ab89ee73cd9ba79:f9c4a41d02587cd6cb58ddb7f5c78d7b1b1db18c59dfc31cf61dee38f6621180f3b5b1ab4b3bb585b7b3e7574f409c84ea9edcbbf62c8ab393203e9e864556c3','Estudiante de Ingenieria de Sistemas. Proyectos de desarrollo.'),
(2,'maya-chen','maya@devdb.test','scrypt:79cdf11e2f2e830d73cb4d24293fd207:da0ed41d2ac6c4d6ac025db91cadb0038061edbf6512c784e93a98c5e9e1bfaf2fa6eb3ad9b598097ef4d2298b439069bd0511d815412205e2588880b46fee74','Desarrollo de interfaces y componentes.'),
(3,'theo-martins','theo@devdb.test','scrypt:0f7981f8b47569e2bd82136f71b4ed62:ef38cbe9e70fb6d08e5b28dc5ebd3e86c77e87b6c89d448a1d251f856614b7a8a9caf4bf4c93585cb829fd992b5bb63889661c264d3338527af7f0509b6b85a7','Desarrollo de videojuegos.');
INSERT INTO repositories(id,name,description,repo_type,visibility,owner_id) VALUES
(1,'aurora-ui','Sistema de componentes para interfaces.','code','public',1),
(2,'neon-drift','Videojuego de carreras arcade.','game','public',3),
(3,'field-notes','Notas e ideas de desarrollo.','document','public',2);
INSERT INTO files(repository_id,file_path,file_name,content,file_size) VALUES
(1,'README.md','README.md','# Aurora UI',11),
(2,'README.md','README.md','# Neon Drift',12),
(3,'README.md','README.md','# Field Notes',13);
INSERT INTO stars(user_id,repository_id) VALUES(2,1),(3,1),(1,2);
INSERT INTO tags(id,name,color) VALUES(1,'React','#7c5cff'),(2,'Game dev','#ed7d55'),(3,'Writing','#01c38e');
INSERT INTO repository_tags(repository_id,tag_id) VALUES(1,1),(2,2),(3,3);
INSERT INTO collaborators(id,repository_id,user_id,role,invited_by,accepted_at) VALUES(1,1,2,'writer',1,NOW());
INSERT INTO collaborator_permissions(collaborator_id,permission_code) VALUES(1,'view'),(1,'edit');
INSERT INTO issues(repository_id,title,description,priority,created_by) VALUES(1,'Mejorar el formulario de acceso','Revisar los mensajes de validacion.','normal',2);
INSERT INTO forum_threads(id,title,content,author_id,category) VALUES(1,'Proyectos de esta semana','Comparte tus avances con la comunidad.',2,'general');
INSERT INTO forum_comments(thread_id,author_id,content) VALUES(1,1,'Estoy trabajando en DevDB.');
INSERT INTO conversations(id,user1_id,user2_id) VALUES(1,1,2);
INSERT INTO messages(conversation_id,sender_id,content) VALUES(1,2,'Bienvenido a DevDB. Como va el proyecto?'),(1,1,'Estamos revisando la base de datos.');
INSERT INTO notifications(user_id,type,title,message,link) VALUES(1,'welcome','Bienvenido a DevDB','Tu espacio de trabajo esta listo.','/library');
INSERT INTO follows(follower_id,following_id) VALUES(1,2),(2,1);
INSERT INTO activity_log(user_id,repository_id,action,action_type) VALUES(1,1,'Created a repository','create');
