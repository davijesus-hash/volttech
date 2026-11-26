
router.post("/categorias/salvar", async (req, res) => {
    const { nome, descricao, imagem_url } = req.body;

    const nomeNormalizado = (nome || "").trim();

    const dadosFormulario = {
        nome: nomeNormalizado,
        descricao: descricao || "",
        imagem_url: imagem_url || ""
    };

    if (!nomeNormalizado) {
        return res.status(400).render("admin/categorias/form", {
            categoria: null,
            erro: "O nome da categoria é obrigatório.",
            dados: dadosFormulario
        });
    }

    try {
        await DB.query(
            `INSERT INTO categorias (nome, descricao, imagem_url)
             VALUES ($1, $2, $3)`,
            [
                nomeNormalizado,
                descricao || "",
                imagem_url || null
            ]
        );

        return res.redirect("/admin/categorias");

    } catch (erro) {
        console.error("Erro ao cadastrar categoria:", erro);

        if (erro.code === "23505") {
            return res.status(409).render("admin/categorias/form", {
                categoria: null,
                erro: "Esta categoria já está cadastrada!",
                dados: dadosFormulario
            });
        }

        return res.status(500).render("admin/categorias/form", {
            categoria: null,
            erro: "Ocorreu um erro ao cadastrar a categoria.",
            dados: dadosFormulario
        });
    }
});
