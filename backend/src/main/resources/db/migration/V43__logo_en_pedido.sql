-- El logo se puede cargar al registrar la tienda; al aprobarla pasa a ser el de la tienda.
ALTER TABLE pedido_tienda ADD COLUMN logo BYTEA;
