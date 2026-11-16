-- ==========================================
-- RESET E CRIAÇÃO COMPLETA DO BANCO VOLTTECH
-- ==========================================

DROP SCHEMA public CASCADE;
CREATE SCHEMA public;

CREATE TABLE usuarios (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    senha VARCHAR(255) NOT NULL,
    situacao VARCHAR(20) DEFAULT 'Ativo',
    permissao VARCHAR(20) DEFAULT 'admin',
    tipo VARCHAR(20) DEFAULT 'admin',
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE categorias (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(100) UNIQUE NOT NULL,
    descricao TEXT,
    imagem_url TEXT
);

CREATE TABLE produtos (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(150) NOT NULL,
    descricao TEXT,
    marca VARCHAR(100) DEFAULT 'VoltTech',
    condicao VARCHAR(50) DEFAULT 'Excelente',
    preco NUMERIC(10, 2) NOT NULL DEFAULT 0,
    quantidade INT NOT NULL DEFAULT 0,
    qtd_minima INT NOT NULL DEFAULT 5,
    imagem_url TEXT,
    categoria_id INT REFERENCES categorias(id) ON DELETE SET NULL,
    ativo BOOLEAN DEFAULT TRUE,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE pedidos (
    id SERIAL PRIMARY KEY,
    usuario_id INT REFERENCES usuarios(id) ON DELETE SET NULL,
    total NUMERIC(10, 2) NOT NULL DEFAULT 0,
    status VARCHAR(30) DEFAULT 'Concluído',
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE itens_pedido (
    id SERIAL PRIMARY KEY,
    pedido_id INT REFERENCES pedidos(id) ON DELETE CASCADE,
    produto_id INT REFERENCES produtos(id) ON DELETE RESTRICT,
    quantidade INT NOT NULL,
    preco_unitario NUMERIC(10, 2) NOT NULL
);

CREATE TABLE movimentacoes (
    id SERIAL PRIMARY KEY,
    produto_id INT REFERENCES produtos(id) ON DELETE CASCADE,
    tipo VARCHAR(20) NOT NULL,
    quantidade INT NOT NULL,
    motivo VARCHAR(255),
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ==========================================
-- DADOS INICIAIS PARA TESTE
-- ==========================================

-- Login: admin@volttech.com | Senha: 123456
INSERT INTO usuarios (nome, email, senha, situacao, permissao, tipo) 
VALUES ('Administrador', 'admin@volttech.com', '123456', 'Ativo', 'admin', 'admin');

INSERT INTO categorias (nome, descricao) VALUES 
('Celular', 'Smartphones recondicionados e testados'),
('Notebook', 'Notebooks corporativos e pessoais'),
('Smartwatch', 'Relógios inteligentes e acessórios');

INSERT INTO produtos (nome, marca, condicao, preco, quantidade, qtd_minima, categoria_id, imagem_url) VALUES
('iPhone 13 Pro 128GB', 'Apple', 'Excelente', 3499.90, 12, 3, 1, 'https://via.placeholder.com/300'),
('MacBook Air M1 8GB', 'Apple', 'Muito bom', 4890.00, 6, 2, 2, 'https://via.placeholder.com/300');

INSERT INTO movimentacoes (produto_id, tipo, quantidade, motivo) VALUES
(1, 'entrada', 12, 'Estoque inicial'),
(2, 'entrada', 6, 'Estoque inicial');