import { useEffect, useState } from "react";
import { AxiosError, AxiosResponse } from "axios";
import { toast } from "react-toastify";
import { format, parseISO } from 'date-fns';
import { isMobile } from 'react-device-detect';
import { api } from "@/services/apiClient";
import { InputGroup } from "@/components/ui/InputGroup";
import CustomButton from "@/components/ui/Buttons";
import BaseModal from "../Base/Index";
import IContador from "@/interfaces/IContador";
import { emailsValidos } from "@/utils/emails";

interface props {
    empresaId: number
    dateIn: string
    dateFim: string
    setClose: () => void
}

export default function EnviarXml({ empresaId, dateIn, dateFim, setClose }: props) {
    const [email, setEmail] = useState('');
    const [sending, setSending] = useState(false);

    // Sugere o e-mail do contador salvo na configuração; o usuário pode trocar só para este envio.
    useEffect(() => {
        api.get(`/v2/XmlContador/${empresaId}`)
            .then(({ data }: AxiosResponse<IContador>) => {
                setEmail(atual => atual || data.email || '');
            })
            .catch(() => { });
    }, [])

    const enviar = async () => {
        if (!emailsValidos(email)) {
            toast.error('Informe um e-mail válido (separe vários por vírgula).');
            return;
        }
        setSending(true);
        await api.post(`/v2/XmlContador/${empresaId}/enviar`, { dataIn: dateIn, dataFim: dateFim, email })
            .then(({ data }: AxiosResponse) => {
                toast.success(`${data.quantidade} XML(s) enviados para ${data.email}.`);
                setClose();
            })
            .catch((err: AxiosError) => {
                toast.error(`Erro ao enviar. ${err.response?.data || err.message}`);
            });
        setSending(false);
    }

    const dia = (d: string) => d ? format(parseISO(d), 'dd/MM/yyyy') : '--';

    return (
        <BaseModal width={isMobile ? '95%' : '520px'} height={'auto'} title={'Enviar XML por e-mail'} isOpen={true} setClose={() => { if (!sending) setClose() }}>
            <p>Período: <strong>{dia(dateIn)}</strong> a <strong>{dia(dateFim)}</strong></p>
            <InputGroup title={'E-mail (vários separados por vírgula)'} value={email} onChange={(e) => setEmail(e.target.value)} />
            {sending && <p>Montando e enviando os arquivos, aguarde...</p>}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
                <CustomButton typeButton={'secondary'} disabled={sending} onClick={setClose}>Cancelar</CustomButton>
                <CustomButton typeButton={'dark'} loading={sending} onClick={enviar}>Enviar</CustomButton>
            </div>
        </BaseModal>
    )
}
