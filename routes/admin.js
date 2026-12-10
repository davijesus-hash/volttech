const express = require("express");
const router = express.Router();
const DB = require("../db");

// ==========================================
// MIDDLEWARE DE PROTEÇÃO
// ==========================================
function requerAdmin(req, res, next) {
    if (req.session && req.session.usuario) {
        return next();
    }
    return res.redirect("/login");
}

router.use(requerAdmin);

// Redireciona /admin direto para /admin/dashboard
router.get("/", (req, res) => {
    res.redirect("/admin/dashboard");
});

// ==========================================
// 1. DASHBOARD (/admin/dashboard)
// ==========================================
router.get("/dashboard", async (req, res) => {
    try {
        let totalProdutos = 0;
        let totalPedidos = 0;
        let produtosAltoEstoque = [];
        let movimentacoes = [];
        let usuarios = [];

        try {
            const resProd = await DB.query("SELECT COUNT(*) FROM produtos WHERE ativo = TRUE");
            totalProdutos = parseInt(resProd.rows[0]?.count || 0);
        } catch (e) { console.error("Aviso produtos:", e.message); }

        try {
            const resPed = await DB.query("SELECT COUNT(*) FROM pedidos");
            totalPedidos = parseInt(resPed.rows[0]?.count || 0);
        } catch (e) { console.error("Aviso pedidos:", e.message); }

        try {
            const resEst = await DB.query("SELECT id, nome, quantidade FROM produtos WHERE ativo = TRUE ORDER BY quantidade DESC LIMIT 8");
            produtosAltoEstoque = resEst.rows || [];
        } catch (e) { console.error("Aviso estoque:", e.message); }

        try {
            const resMov = await DB.query(`
                SELECT m.id, COALESCE(p.nome, 'Produto Removido') AS produto, m.tipo, m.quantidade, m.criado_em 
                FROM movimentacoes m
                LEFT JOIN produtos p ON p.id = m.produto_id
                ORDER BY m.criado_em DESC LIMIT 6
            `);
            movimentacoes = resMov.rows || [];
        } catch (e) { console.error("Aviso movimentacoes:", e.message); }

        try {
            const resUser = await DB.query("SELECT id, nome, email, COALESCE(situacao, 'Ativo') AS situacao FROM usuarios ORDER BY id DESC");
            usuarios = resUser.rows || [];
        } catch (e) { console.error("Aviso usuarios:", e.message); }

        res.render("admin/dashboard", {
            vendasMes: 24500.0,
            totalPedidos,
            totalProdutos,
            produtosAltoEstoque,
            movimentacoes,
            usuarios
        });
    } catch (erro) {
        console.error("Erro no dashboard:", erro);
        res.status(500).send("Erro ao carregar o painel administrativo.");
    }
});

// ==========================================
// 2. PRODUTOS / ESTOQUE ADMIN (/admin/produtos)
// ==========================================
router.get(["/produtos", "/estoque"], async (req, res) => {
    try {
        const resultado = await DB.query("SELECT * FROM produtos WHERE ativo = TRUE ORDER BY id DESC");
        res.render("admin/produtos/lista", { produtos: resultado.rows });
    } catch (erro) {
        console.error("Erro ao carregar estoque:", erro);
        res.render("admin/produtos/lista", { produtos: [] });
    }
});

router.get("/produtos/novo", async (req, res) => {
    try {
        const categorias = await DB.query("SELECT * FROM categorias ORDER BY nome");
        res.render("admin/produtos/form", { produto: null, categorias: categorias.rows });
    } catch (erro) {
        res.render("admin/produtos/form", { produto: null, categorias: [] });
    }
});

router.post("/produtos/salvar", async (req, res) => {
    const { nome, marca, preco, quantidade, qtd_minima, condicao, categoria_id, imagem_url } = req.body;
    try {
        const catId = categoria_id && categoria_id.toString().trim() !== "" ? parseInt(categoria_id) : null;
        const qtdInicial = parseInt(quantidade) || 0;

        const resProd = await DB.query(
            `INSERT INTO produtos (nome, marca, preco, quantidade, qtd_minima, condicao, categoria_id, imagem_url)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
            [
                nome,
                marca || "VoltTech",
                parseFloat(preco) || 0.0,
                qtdInicial,
                parseInt(qtd_minima) || 5,
                condicao || "Excelente",
                catId,
                imagem_url || "https://via.placeholder.com/300"
            ]
        );

        if (resProd.rows.length > 0 && qtdInicial > 0) {
            await DB.query(
                `INSERT INTO movimentacoes (produto_id, tipo, quantidade, motivo, criado_em)
                 VALUES ($1, 'entrada', $2, 'Cadastro inicial de produto', NOW())`,
                [resProd.rows[0].id, qtdInicial]
            );
        }

        res.redirect("/admin/produtos");
    } catch (erro) {
        console.error("Erro ao salvar novo produto:", erro);
        res.redirect("/admin/produtos/novo");
    }
});

router.get("/produtos/editar/:id", async (req, res) => {
    const { id } = req.params;
    try {
        const produtoRes = await DB.query("SELECT * FROM produtos WHERE id = $1", [id]);
        if (produtoRes.rows.length === 0) {
            return res.redirect("/admin/produtos");
        }

        let categorias = [];
        try {
            const catRes = await DB.query("SELECT * FROM categorias ORDER BY nome");
            categorias = catRes.rows;
        } catch (e) {
            console.error("Aviso ao carregar categorias:", e.message);
        }

        res.render("admin/produtos/form", {
            produto: produtoRes.rows[0],
            categorias
        });
    } catch (erro) {
        console.error("Erro ao abrir tela de edição:", erro);
        res.redirect("/admin/produtos");
    }
});

router.post("/produtos/editar/:id", async (req, res) => {
    const { id } = req.params;
    const { nome, marca, preco, condicao, quantidade, qtd_minima, imagem_url, categoria_id } = req.body;

    try {
        const prodAntigo = await DB.query("SELECT quantidade FROM produtos WHERE id = $1", [parseInt(id)]);
        const qtdAntiga = prodAntigo.rows[0] ? prodAntigo.rows[0].quantidade : 0;
        const novaQtd = parseInt(quantidade) || 0;
        const diferenca = novaQtd - qtdAntiga;

        const catId = categoria_id && categoria_id.toString().trim() !== "" ? parseInt(categoria_id) : null;

        await DB.query(`
            UPDATE produtos 
            SET nome = $1, 
                marca = $2, 
                preco = $3, 
                condicao = $4, 
                quantidade = $5, 
                qtd_minima = $6, 
                imagem_url = $7,
                categoria_id = $8
            WHERE id = $9
        `, [
            nome,
            marca || "VoltTech",
            parseFloat(preco) || 0.0,
            condicao || "Excelente",
            novaQtd,
            parseInt(qtd_minima) || 5,
            imagem_url || "https://via.placeholder.com/300",
            catId,
            parseInt(id)
        ]);

        if (diferenca !== 0) {
            const tipo = diferenca > 0 ? "entrada" : "saida";
            await DB.query(
                `INSERT INTO movimentacoes (produto_id, tipo, quantidade, motivo, criado_em)
                 VALUES ($1, $2, $3, 'Ajuste manual na edição do produto', NOW())`,
                [parseInt(id), tipo, Math.abs(diferenca)]
            );
        }

        res.redirect("/admin/produtos");
    } catch (erro) {
        console.error("Erro ao atualizar produto:", erro);
        res.redirect("/admin/produtos");
    }
});

router.post("/produtos/deletar/:id", async (req, res) => {
    const { id } = req.params;
    try {
        await DB.query("UPDATE produtos SET ativo = FALSE WHERE id = $1", [parseInt(id)]);
        res.redirect("/admin/produtos");
    } catch (erro) {
        console.error("Erro ao deletar produto:", erro);
        res.redirect("/admin/produtos");
    }
});

// ==========================================
// 3. USUÁRIOS (/admin/usuarios)
// ==========================================
router.get("/usuarios", async (req, res) => {
    try {
        const resultado = await DB.query("SELECT id, nome, email, COALESCE(situacao, 'Ativo') AS situacao FROM usuarios ORDER BY id ASC");
        res.render("admin/usuarios/lista", { usuarios: resultado.rows });
    } catch (erro) {
        res.render("admin/usuarios/lista", { usuarios: [] });
    }
});

router.get("/usuarios/novo", (req, res) => res.render("admin/usuarios/form"));

router.post("/usuarios/salvar", async (req, res) => {
    const { nome, email, senha, situacao } = req.body;
    try {
        await DB.query(
            "INSERT INTO usuarios (nome, email, senha, situacao, permissao) VALUES ($1, $2, $3, $4, 'admin')",
            [nome, email, senha || "123456", situacao || "Ativo"]
        );
        res.redirect("/admin/usuarios");
    } catch (erro) {
        res.redirect("/admin/usuarios/novo");
    }
});

router.post("/usuarios/deletar/:id", async (req, res) => {
    const idParaExcluir = parseInt(req.params.id);

    try {
        // Impede que o usuário logado exclua a própria conta
        if (req.session.usuario && req.session.usuario.id === idParaExcluir) {
            return res.redirect("/admin/usuarios");
        }

        await DB.query("DELETE FROM usuarios WHERE id = $1", [idParaExcluir]);
        res.redirect("/admin/usuarios");
    } catch (erro) {
        console.error("Erro ao excluir usuário:", erro);
        res.redirect("/admin/usuarios");
    }
});

router.get("/usuarios/editar/:id", async (req, res) => {
    try {
        const resultado = await DB.query(
            "SELECT id, nome, email, situacao, tipo FROM usuarios WHERE id = $1",
            [req.params.id]
        );
        if (resultado.rows.length === 0) return res.redirect("/admin/usuarios");

        res.render("admin/usuarios/form", {
            usuarioForm: resultado.rows[0],
            erro: null
        });
    } catch (erro) {
        console.error(erro);
        res.redirect("/admin/usuarios");
    }
});

// SALVAR EDIÇÃO DO USUÁRIO
router.post("/usuarios/editar/:id", async (req, res) => {
    const { id } = req.params;
    const { nome, email, senha, situacao } = req.body;

    try {
        if (!nome || !nome.trim() || !email || !email.trim()) {
            return res.render("admin/usuarios/form", {
                usuarioForm: { id, nome, email, situacao },
                erro: "Preencha o nome e o e-mail do usuário."
            });
        }

        const emailNormalizado = email.trim().toLowerCase();
        const situacaoValida = situacao === "Inativo" ? "Inativo" : "Ativo";

        if (senha && senha.trim().length > 0) {
            if (senha.length < 8) {
                return res.render("admin/usuarios/form", {
                    usuarioForm: { id, nome, email, situacao },
                    erro: "A nova senha deve ter pelo menos 8 caracteres."
                });
            }

            const senhaHash = await bcrypt.hash(senha, 12);
            await DB.query(
                `UPDATE usuarios
                 SET nome = $1, email = $2, senha = $3, situacao = $4
                 WHERE id = $5`,
                [nome.trim(), emailNormalizado, senhaHash, situacaoValida, id]
            );
        } else {
            await DB.query(
                `UPDATE usuarios
                 SET nome = $1, email = $2, situacao = $3
                 WHERE id = $4`,
                [nome.trim(), emailNormalizado, situacaoValida, id]
            );
        }

        res.redirect("/admin/usuarios");
    } catch (erro) {
        const mensagemErro = erro.code === "23505"
            ? "Este e-mail já está cadastrado para outro usuário."
            : "Erro ao atualizar o usuário.";

        res.render("admin/usuarios/form", {
            usuarioForm: { id, nome, email, situacao },
            erro: mensagemErro
        });
    }
});

// ==========================================
// 4. CATEGORIAS (/admin/categorias)
// ==========================================
router.get("/categorias", async (req, res) => {
    try {
        const resultado = await DB.query("SELECT * FROM categorias ORDER BY id ASC");
        res.render("admin/categorias/lista", { categorias: resultado.rows });
    } catch (erro) {
        res.render("admin/categorias/lista", { categorias: [] });
    }
});

router.get("/categorias/nova", (req, res) => res.render("admin/categorias/form", { categoria: null }));

router.post("/categorias/salvar", async (req, res) => {
    const { nome, descricao, imagem_url } = req.body;
    try {
        await DB.query(
            "INSERT INTO categorias (nome, descricao, imagem_url) VALUES ($1, $2, $3)",
            [nome, descricao, imagem_url || null]
        );
        res.redirect("/admin/categorias");
    } catch (erro) {
        res.redirect("/admin/categorias/nova");
    }
});

router.get("/categorias/editar/:id", async (req, res) => {
    try {
        const resultado = await DB.query("SELECT * FROM categorias WHERE id = $1", [req.params.id]);
        if (resultado.rows.length === 0) return res.redirect("/admin/categorias");
        res.render("admin/categorias/form", { categoria: resultado.rows[0] });
    } catch (erro) {
        res.redirect("/admin/categorias");
    }
});

router.post("/categorias/editar/:id", async (req, res) => {
    const { nome, descricao, imagem_url } = req.body;
    try {
        await DB.query(
            "UPDATE categorias SET nome = $1, descricao = $2, imagem_url = $3 WHERE id = $4",
            [nome, descricao, imagem_url || null, req.params.id]
        );
        res.redirect("/admin/categorias");
    } catch (erro) {
        res.redirect("/admin/categorias");
    }
});

// ==========================================
// 5. MOVIMENTAÇÕES (/admin/movimentacoes)
// ==========================================
router.get("/movimentacoes", async (req, res) => {
    try {
        const resultado = await DB.query(`
            SELECT m.id, COALESCE(p.nome, 'Produto Removido') AS produto, 
                   m.tipo, m.quantidade, m.motivo, m.criado_em
            FROM movimentacoes m
            LEFT JOIN produtos p ON p.id = m.produto_id
            ORDER BY m.criado_em DESC
        `);
        res.render("admin/movimentacoes/lista", { movimentacoes: resultado.rows });
    } catch (erro) {
        console.error("Erro ao listar movimentações:", erro);
        res.render("admin/movimentacoes/lista", { movimentacoes: [] });
    }
});

router.get("/movimentacoes/nova", async (req, res) => {
    try {
        const produtos = await DB.query("SELECT id, nome, quantidade FROM produtos WHERE ativo = TRUE ORDER BY nome");
        res.render("admin/movimentacoes/form", { produtos: produtos.rows, erro: null });
    } catch (erro) {
        res.render("admin/movimentacoes/form", { produtos: [], erro: "Erro ao carregar produtos." });
    }
});

router.post("/movimentacoes/salvar", async (req, res) => {
    const { produto_id, tipo, quantidade, motivo } = req.body;
    const prodId = parseInt(produto_id);
    const qtd = parseInt(quantidade);
    const tipoNorm = tipo && tipo.toLowerCase() === "saida" ? "saida" : "entrada";

    const cliente = await DB.connect();
    try {
        await cliente.query("BEGIN");

        const prodRes = await cliente.query(
            "SELECT quantidade FROM produtos WHERE id = $1 AND ativo = TRUE FOR UPDATE",
            [prodId]
        );

        if (prodRes.rows.length === 0) {
            await cliente.query("ROLLBACK");
            const produtos = await DB.query("SELECT id, nome, quantidade FROM produtos WHERE ativo = TRUE ORDER BY nome");
            return res.render("admin/movimentacoes/form", { produtos: produtos.rows, erro: "Produto não encontrado." });
        }

        const estoqueAtual = prodRes.rows[0].quantidade;

        if (tipoNorm === "saida" && estoqueAtual < qtd) {
            await cliente.query("ROLLBACK");
            const produtos = await DB.query("SELECT id, nome, quantidade FROM produtos WHERE ativo = TRUE ORDER BY nome");
            return res.render("admin/movimentacoes/form", {
                produtos: produtos.rows,
                erro: `Estoque insuficiente! Disponível: ${estoqueAtual} un.`
            });
        }

        const variacao = tipoNorm === "entrada" ? qtd : -qtd;

        await cliente.query(
            "UPDATE produtos SET quantidade = quantidade + $1 WHERE id = $2",
            [variacao, prodId]
        );

        await cliente.query(
            `INSERT INTO movimentacoes (produto_id, tipo, quantidade, motivo, criado_em)
             VALUES ($1, $2, $3, $4, NOW())`,
            [prodId, tipoNorm, qtd, motivo && motivo.trim() ? motivo.trim() : null]
        );

        await cliente.query("COMMIT");
        res.redirect("/admin/movimentacoes");
    } catch (erro) {
        await cliente.query("ROLLBACK");
        console.error("Erro ao salvar movimentação:", erro);
        res.redirect("/admin/movimentacoes/nova");
    } finally {
        cliente.release();
    }
});

module.exports = router;