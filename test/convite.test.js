const {test}=require("node:test");
const assert=require("node:assert/strict");
const Module=require("node:module");
const original=Module._load;
let acessos=0;
Module._load=function(name,...args){
    if(name==="../models/User") return {findOne:async()=>{acessos++;throw Error("Acesso indevido ao banco");}};
    if(name==="bcrypt") return {};
    return original.call(this,name,...args);
};
let controller;
try{controller=require("../src/controllers/authController");}finally{Module._load=original;}
test("cadastro sem código de convite configurado ou válido é bloqueado antes de consultar o banco",async()=>{
    const anterior=process.env.REGISTRATION_CODE;
    try {
        for(const [config,convite] of [[undefined,""],["segredo-redacao","errado"],["segredo-redacao",undefined]]){
            if(config===undefined) delete process.env.REGISTRATION_CODE; else process.env.REGISTRATION_CODE=config;
            const res={status(n){this.code=n;return this;},json(obj){this.body=obj;return this;}};
            await controller.cadastrarUsuario({body:{username:"teste",password:"senha-segura",convite}},res,err=>{throw err;});
            assert.equal(res.code,403);
            assert.equal(res.body.sucesso,false);
        }
        assert.equal(acessos,0);
    } finally {if(anterior===undefined)delete process.env.REGISTRATION_CODE;else process.env.REGISTRATION_CODE=anterior;}
});
