-- Switch the load-test accounts off again. Nothing is deleted: their orders keep a real owner.
\set ON_ERROR_STOP on
UPDATE identity.user_account SET enabled = false, updated_at = now() WHERE email LIKE 'load_____@' || :'domain';
