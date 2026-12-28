import { useContext, useEffect, useState } from 'react';
import styles from './styles.module.scss';
import { api } from '@/services/apiClient';
import { AuthContext } from '@/contexts/AuthContext';
import IUsuario from '@/interfaces/IUsuario';
import { AxiosError, AxiosResponse } from 'axios';
import { toast } from 'react-toastify';
import { InputForm, InputGroup } from '@/components/ui/InputGroup';
import SelectSimNao from '@/components/Selects/SelectSimNao';
import SelectLista from '@/components/Selects/SelectLista';
import { FieldValues, UseFormSetValue, useForm } from 'react-hook-form';
import { register } from 'module';
import { Button } from 'react-bootstrap';
import CustomButton from '@/components/ui/Buttons';
import { fGetNumber, fGetOnlyNumber } from '@/utils/functions';
import IWebService from '@/interfaces/IWebService';
import IEmpresa from '@/interfaces/IEmpresa';
import Loading from '@/components/Loading';
import SelectCidade from '@/components/Selects/SelectCidade';
import SelectEstado from '@/components/Selects/SelectEstado';
import { apiViaCep } from '@/services/apiViaCep';
import IContador from '@/interfaces/IContador';
import { emailsValidos } from '@/utils/emails';


export default function Configuracao() {
    const { getUser } = useContext(AuthContext);
    const [user, setUser] = useState<IUsuario>();

    const {
        register,
        getValues,
        setValue,
        handleSubmit,
        formState: { errors } } =
        useForm();



    useEffect(() => {
        const loadData = async () => {
            let user = await getUser();
            setUser(user);
        }
        loadData();
    }, [])





    if (!user) {
        return <></>
    }
    return (
        <div className={styles.page}>
            <ConfiguracaoNFCE handleSubmit={handleSubmit} setValue={setValue} register={register} errors={errors} user={user} />
            <ConfiguracaoEmpresa getValues={getValues} handleSubmit={handleSubmit} setValue={setValue} register={register} errors={errors} user={user} />
            <ConfiguracaoContador user={user} />

        </div>
    )


}

type props = {
    user: IUsuario
    register: any
    errors: any
    setValue: UseFormSetValue<FieldValues>
    handleSubmit: any
    getValues?: any
}


const ConfiguracaoNFCE = ({ handleSubmit, user, register, errors, setValue }: props) => {
    const [config, setConfig] = useState<IWebService>()

    const loadData = async () => {
        await api.get(`/ConfigNFCE/Select?empresaId=${user.empresaSelecionada}`)
            .then(({ data }: AxiosResponse) => {
                setConfig(data);

            }).catch((err: AxiosError) => {
                toast.error(`Erro ao carregar configuracao. ${err.response?.data || err.message}`);
            })

    }


    useEffect(() => {
        loadData();

    }, [])

    if (!config) {
        return <></>
    }

    function getFile() {
        let input = document.createElement("input");
        input.type = "file";
        input.click();
        input.onchange = (e: Event) => {
            const target = e.target as HTMLInputElement;
            const files = target.files as FileList;
            let formData = new FormData();
            formData.append('file', files[0], files[0].name)
            formData.append('empresa', config.empresaId.toString())
           
            api.put(`ConfigNFCE/SetCertificado`, formData, { headers: { "Content-Type": 'multipart/form-data' } })
                .then(({ data }: AxiosResponse) => {
                    setValue('fileName', files[0].name)
                    setConfig({ ...config, fileName: files[0].name })
                    toast.success(`Certificado enviado com sucesso!`);
                }).catch((err: AxiosError) => {
                    toast.error(`Erro ao enviar certificado`);
                })
        }

    }
    const onSubmit = async (data: any) => {
        // Busca a config atual: o certificado enviado via SetCertificado não está no state carregado no mount
        const atual: IWebService = await api.get(`/ConfigNFCE/Select?empresaId=${user.empresaSelecionada}`)
            .then(({ data }: AxiosResponse) => data)
            .catch(() => config);
        const novo = {
            ...atual,
            certSenha: data.certSenha,
            serieNf: fGetNumber(data.serie),
            numeracaoNf: fGetNumber(data.nnfNfe),
            numeracaoNfce: fGetNumber(data.nnfNfce),
            isHomologacao: Number(data.isHomologacao),
            idCsc: data.idCsc,
            csc: data.csc,
            // Reforma Tributária: vêm do state (campos controlados), não do react-hook-form
            preencheIS: !!config.preencheIS,
            preencheIBSCBS: !!config.preencheIBSCBS,
            tpRegimeIBSCBS: config.tpRegimeIBSCBS ?? null,
            aliqEfetivaIBSSN: config.aliqEfetivaIBSSN ?? null,
            aliqEfetivaCBSSN: config.aliqEfetivaCBSSN ?? null,
            reformaDataInicio: config.reformaDataInicio || null,
            reformaAliqIBSUF: config.reformaAliqIBSUF ?? null,
            reformaAliqIBSMun: config.reformaAliqIBSMun ?? null,
            reformaAliqCBS: config.reformaAliqCBS ?? null,
            reformaIbsCbsNaBaseIcms: !!config.reformaIbsCbsNaBaseIcms,
        };
        for (const v of [novo.reformaAliqIBSUF, novo.reformaAliqIBSMun, novo.reformaAliqCBS]) {
            if (v != null && (v < 0 || v >= 100)) {
                toast.error('As alíquotas de IBS e CBS devem estar entre 0 e 99,9999.');
                return;
            }
        }
        for (const v of [novo.aliqEfetivaIBSSN, novo.aliqEfetivaCBSSN]) {
            if (v != null && (v < 0 || v >= 1000)) {
                toast.error('As alíquotas efetivas do Simples devem estar entre 0 e 999,9999.');
                return;
            }
        }
        setConfig(novo);
        api.put(`ConfigNFCE/Update`, novo)
            .then(({ data }: AxiosResponse) => {
                toast.success(`objeto cadastrado com sucesso!`);
            })
            .catch((err: AxiosError) => {
                toast.error(`Erro ao criar objeto. ${err.response?.data}`);
            })
    }



    return (
        <div className={styles.container}>
            <h5>
                Configuração NFC-e / NF-e
                <span className={config.isHomologacao ? styles.badgeHomolog : styles.badgeProducao}>
                    {config.isHomologacao ? 'Homologação' : 'Produção'}
                </span>
            </h5>

            <div className={styles.section}>
                <h6>Ambiente</h6>
                <div className={styles.grid}>
                    <div className={styles.selectGroup} style={{ width: '33%', minWidth: 200 }}>
                        <label>Ambiente de emissão</label>
                        <select {...register('isHomologacao', {
                            onChange: (e: any) => setConfig({ ...config, isHomologacao: Number(e.target.value) })
                        })} defaultValue={config.isHomologacao ? '1' : '0'}>
                            <option value="1">Homologação (testes)</option>
                            <option value="0">Produção</option>
                        </select>
                    </div>
                </div>
            </div>

            <div className={styles.section}>
                <h6>Certificado digital</h6>
                <div className={styles.certRow}>
                    <InputForm readOnly={true} width={'100%'} title={'Arquivo .pfx'} register={register} errors={errors} inputName={'fileName'} defaultValue={config.fileName || 'Nenhum arquivo selecionado'} />
                    <CustomButton onClick={getFile} style={{ width: '200px', height: '38px', marginBottom: '4px' }} typeButton={'dark'}>Carregar arquivo</CustomButton>
                </div>
                <div className={styles.grid}>
                    <InputForm width={'33%'} title={'Senha do certificado'} type="password" autoComplete="new-password" placeholder={config.fileName ? 'Deixe em branco para manter a atual' : ''} register={register} errors={errors} inputName={'certSenha'} defaultValue="" />
                </div>
            </div>

            <div className={styles.section}>
                <h6>Numeração</h6>
                <div className={styles.grid}>
                    <InputForm width={'33%'} title={'Série'} register={register} errors={errors} inputName={'serie'} defaultValue={config.serieNf} />
                    <InputForm width={'33%'} title={'Próx. número NFC-e'} register={register} errors={errors} inputName={'nnfNfce'} defaultValue={config.numeracaoNfce} />
                    <InputForm width={'33%'} title={'Próx. número NF-e'} register={register} errors={errors} inputName={'nnfNfe'} defaultValue={config.numeracaoNf} />
                </div>
            </div>

            <div className={styles.section}>
                <h6>CSC (NFC-e)</h6>
                <div className={styles.grid}>
                    <InputForm width={'33%'} title={'ID do CSC'} register={register} errors={errors} inputName={'idCsc'} defaultValue={config.idCsc} />
                    <InputForm width={'67%'} title={'Código CSC'} register={register} errors={errors} inputName={'csc'} defaultValue={config.csc} />
                </div>
            </div>

            <div className={styles.section}>
                <h6>Reforma Tributária (IBS / CBS)</h6>
                <div className={styles.grid}>
                    <InputGroup width={'33%'} minWidth={'200px'} type="date" title={'Data de início (vazio = desligada)'}
                        value={(config.reformaDataInicio || '').substring(0, 10)}
                        onChange={(e) => setConfig({ ...config, reformaDataInicio: e.target.value || null })} />
                    <InputGroup width={'33%'} minWidth={'200px'} type="number" step="0.0001" title={'Alíquota IBS UF (%)'}
                        value={config.reformaAliqIBSUF ?? ''}
                        onChange={(e) => setConfig({ ...config, reformaAliqIBSUF: numOuNulo(e.target.value) })} />
                    <InputGroup width={'33%'} minWidth={'200px'} type="number" step="0.0001" title={'Alíquota IBS município (%)'}
                        value={config.reformaAliqIBSMun ?? ''}
                        onChange={(e) => setConfig({ ...config, reformaAliqIBSMun: numOuNulo(e.target.value) })} />
                    <InputGroup width={'33%'} minWidth={'200px'} type="number" step="0.0001" title={'Alíquota CBS (%)'}
                        value={config.reformaAliqCBS ?? ''}
                        onChange={(e) => setConfig({ ...config, reformaAliqCBS: numOuNulo(e.target.value) })} />
                    <SelectSimNao width={'33%'} title={'IBS/CBS entram na base do ICMS (cascata)'}
                        selected={config.reformaIbsCbsNaBaseIcms} setSelected={(v) => setConfig({ ...config, reformaIbsCbsNaBaseIcms: v })} />
                    <SelectSimNao width={'33%'} title={'Preencher grupo IBS/CBS na nota'}
                        selected={config.preencheIBSCBS} setSelected={(v) => setConfig({ ...config, preencheIBSCBS: v })} />
                    <SelectSimNao width={'33%'} title={'Preencher Imposto Seletivo (IS)'}
                        selected={config.preencheIS} setSelected={(v) => setConfig({ ...config, preencheIS: v })} />
                    <SelectLista width={'33%'} title={'Regime IBS/CBS (Simples, NT 2026.005)'}
                        selected={config.tpRegimeIBSCBS}
                        options={[
                            { value: '', label: 'Não informar (padrão)' },
                            { value: '1', label: '1 - Simples com regime regular IBS/CBS' },
                            { value: '2', label: '2 - Normal, opção pendente CRT 1, sem regular' },
                            { value: '3', label: '3 - Normal, opção pendente CRT 2, sem regular' },
                            { value: '4', label: '4 - Normal, opção pendente, com regular' },
                        ]}
                        setSelected={(v) => setConfig({ ...config, tpRegimeIBSCBS: numOuNulo(v) })} />
                    <InputGroup width={'33%'} minWidth={'200px'} type="number" step="0.0001" title={'Alíquota efetiva IBS Simples (%)'}
                        value={config.aliqEfetivaIBSSN ?? ''}
                        onChange={(e) => setConfig({ ...config, aliqEfetivaIBSSN: numOuNulo(e.target.value) })} />
                    <InputGroup width={'33%'} minWidth={'200px'} type="number" step="0.0001" title={'Alíquota efetiva CBS Simples (%)'}
                        value={config.aliqEfetivaCBSSN ?? ''}
                        onChange={(e) => setConfig({ ...config, aliqEfetivaCBSSN: numOuNulo(e.target.value) })} />
                </div>
            </div>

            <div className={styles.button}>
                <CustomButton typeButton={'dark'} style={{ width: '200px', height: '40px' }} onClick={() => { handleSubmit(onSubmit)() }}>Confirmar</CustomButton>
            </div>
        </div>
    )
}

const numOuNulo = (v: string): number | null => (v === '' || isNaN(Number(v)) ? null : Number(v));

const ConfiguracaoEmpresa = ({ handleSubmit, user, register, errors, setValue, getValues }: props) => {

    const [objeto, setObjeto] = useState<IEmpresa>()
    const [sending, setSending] = useState(false);

    const loadData = async () => {
        await api.get(`/Empresa/Select?Id=${user.empresaSelecionada}`)
            .then(({ data }: AxiosResponse) => {
                setObjeto(data);

            }).catch((err: AxiosError) => {
                toast.error(`Erro ao carregar empresa. ${err.response?.data || err.message}`);
            })

    }

    useEffect(() => {
        loadData();

    }, [])


    function getCep() {
        let cep = fGetOnlyNumber(getValues("cep"));
        apiViaCep.get(`/${cep}/json`)
            .then(({ data }: AxiosResponse) => {
                setObjeto({ ...objeto, endereco: data.logradouro, bairro: data.bairro, cidade: data.localidade, uf: data.uf, codCidade: data.ibge })
                setValue("endereco", data.logradouro);
                setValue("bairro", data.bairro);

            }).catch((err: AxiosError) => {
                toast.error(`Erro ao buscar o cep. ${err.message}`);
            })
        console.log(cep);
    }

    const onSubmit = async (data: any) => {
        setSending(true);
        objeto.cnpj = data.cnpj;
        objeto.inscricaoEstadual = data.inscricaoEstadual;
        objeto.nomeFantasia = data.nomeFantasia;
        objeto.razaoSocial = data.razaoSocial;
        objeto.endereco = data.endereco;
        objeto.nro = data.nro;
        objeto.complemento = data.complemento;
        objeto.cep = data.cep;
        objeto.bairro = data.bairro;
        objeto.email = data.email;
        objeto.telefone = data.telefone;
        if (objeto.id > 0) {
            api.put(`Empresa/Update`, objeto)
                .then(({ data }: AxiosResponse) => {
                    toast.success(`Empresa atualizada com sucesso!`);
                })
                .catch((err: AxiosError) => {
                    toast.error(`Erro ao atualizar empresa. ${err.response?.data}`);
                })
        }
        setSending(false);
    }





    if (!objeto) {
        return <></>
    }

    return (
        <div className={styles.container}>
            <h5>Dados da Empresa</h5>
            <InputForm defaultValue={objeto.cnpj} width={'50%'} title={'CNPJ / CPF'} errors={errors} inputName={"cnpj"} register={register} />
            <InputForm defaultValue={objeto.inscricaoEstadual} width={'50%'} title={'IE / RG'} errors={errors} inputName={"inscricaoEstadual"} register={register} />
            <InputForm defaultValue={objeto.nomeFantasia} width={'50%'} title={'Nome Fantasia'} errors={errors} inputName={"nomeFantasia"} register={register} />
            <InputForm defaultValue={objeto.razaoSocial} width={'50%'} title={'Razao Social'} errors={errors} inputName={"razaoSocial"} register={register} />
            <InputForm defaultValue={objeto.endereco} width={'50%'} title={'Logradouro'} errors={errors} inputName={"endereco"} register={register} />
            <InputForm defaultValue={objeto.nro} width={'15%'} title={'Nro'} errors={errors} inputName={"nro"} register={register} />
            <InputForm defaultValue={objeto.complemento} width={'15%'} title={'Compl.'} errors={errors} inputName={"complemento"} register={register} />
            <InputForm onBlur={getCep} defaultValue={objeto.cep} width={'20%'} title={'CEP'} errors={errors} inputName={"cep"} register={register} />
            <InputForm defaultValue={objeto.bairro} width={'20%'} title={'Bairro'} errors={errors} inputName={"bairro"} register={register} />
            <SelectEstado selected={objeto.uf} setSelected={(v) => {
                setObjeto({ ...objeto, uf: v.sigla })
            }} width={'23%'} />
            <SelectCidade uf={objeto.uf} selected={objeto.codCidade} setSelected={(v) => {
                setObjeto({ ...objeto, codCidade: v.id, cidade: v.nome })
            }} width={'23%'} />
            <InputForm defaultValue={objeto.email} width={'50%'} title={'Email'} errors={errors} inputName={"email"} register={register} />
            <InputForm defaultValue={objeto.telefone} width={'50%'} title={'Telefone'} errors={errors} inputName={"telefone"} register={register} />
            <div className={styles.button}>
                <CustomButton typeButton={'dark'} loading={sending} onClick={() => { handleSubmit(onSubmit)() }}>Confirmar</CustomButton>
            </div>
        </div>
    )


}

const ConfiguracaoContador = ({ user }: { user: IUsuario }) => {
    const [dados, setDados] = useState<IContador>()
    const [sending, setSending] = useState(false);

    useEffect(() => {
        api.get(`/v2/XmlContador/${user.empresaSelecionada}`)
            .then(({ data }: AxiosResponse<IContador>) => {
                setDados(data);
            }).catch((err: AxiosError) => {
                toast.error(`Erro ao carregar os dados do contador. ${err.response?.data || err.message}`);
            })
    }, [])

    if (!dados) {
        return <></>
    }

    const emailInvalido = (dados.envioAutomatico || !!dados.email?.trim()) && !emailsValidos(dados.email);

    const salvar = async () => {
        if (emailInvalido) {
            toast.error('Informe um e-mail válido do contador (separe vários por vírgula).');
            return;
        }
        setSending(true);
        await api.post(`/v2/XmlContador/${user.empresaSelecionada}`, {
            cnpj: dados.cnpj,
            email: dados.email,
            envioAutomatico: dados.envioAutomatico
        })
            .then(({ data }: AxiosResponse<IContador>) => {
                setDados({ ...dados, ...data });
                toast.success(`Dados do contador salvos com sucesso!`);
            })
            .catch((err: AxiosError) => {
                toast.error(`Erro ao salvar. ${err.response?.data || err.message}`);
            })
        setSending(false);
    }

    const ultimo = dados.ultimoEnvio;
    const referencia = ultimo ? `${String(ultimo.mesRef).padStart(2, '0')}/${ultimo.anoRef}` : '';

    return (
        <div className={styles.container}>
            <h5>Dados do Contador / Responsável Contábil</h5>
            <InputGroup width={'33%'} minWidth={'200px'} title={'CNPJ / CPF do contador'} maxLength={20}
                value={dados.cnpj} onChange={(e) => setDados({ ...dados, cnpj: e.target.value })} />
            <InputGroup width={'47%'} minWidth={'250px'} title={'E-mail (vários separados por vírgula)'} maxLength={500}
                value={dados.email} invalid={emailInvalido} onChange={(e) => setDados({ ...dados, email: e.target.value })} />
            <SelectSimNao width={'20%'} title={'Envio automático do XML'}
                selected={dados.envioAutomatico} setSelected={(v) => setDados({ ...dados, envioAutomatico: v })} />
            <div style={{ width: '100%', padding: '4px 8px', fontSize: '0.85rem', color: '#6b7280' }}>
                Com o envio automático ligado, no começo de cada mês os XMLs do mês anterior são enviados para o e-mail acima.
                {ultimo && (ultimo.enviado
                    ? <div>Último envio automático ({referencia}): {ultimo.quantidade > 0 ? `${ultimo.quantidade} XML(s) enviados.` : 'não havia XML no mês.'}</div>
                    : <div style={{ color: '#b91c1c' }}>O envio automático de {referencia} ainda não foi concluído{ultimo.erro ? `: ${ultimo.erro}` : '.'}</div>)}
            </div>
            <div className={styles.button}>
                <CustomButton typeButton={'dark'} style={{ width: '200px', height: '40px' }} loading={sending} onClick={salvar}>Confirmar</CustomButton>
            </div>
        </div>
    )
}
