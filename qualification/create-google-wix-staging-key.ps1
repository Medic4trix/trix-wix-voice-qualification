& {
    $ErrorActionPreference = "Stop"
    $projetoTrix = "aerial-valor-456218-n9"
    $contaTrix = "trix-wix-staging@$projetoTrix.iam.gserviceaccount.com"
    $gcloudTrix = "$env:LOCALAPPDATA\Google\Cloud SDK\google-cloud-sdk\bin\gcloud.cmd"
    if (-not (Test-Path -LiteralPath $gcloudTrix)) {
        $comandoTrix = Get-Command gcloud.cmd -ErrorAction SilentlyContinue
        if (-not $comandoTrix) { throw "gcloud nao localizado." }
        $gcloudTrix = $comandoTrix.Source
    }
    if (-not (Get-Command Set-Clipboard -ErrorAction SilentlyContinue)) {
        throw "Area de transferencia indisponivel."
    }

    $acessoTrix = $respostaTrix = $jsonTrix = $credencialTrix = $pedidoTrix = $null
    $recursoTrix = $identificadorTrix = $null
    $concluidoTrix = $false
    $criacaoSolicitadaTrix = $false
    $etapaTrix = "PREFLIGHT"
    try {
        $listaTrix = & $gcloudTrix iam service-accounts keys list "--iam-account=$contaTrix" "--project=$projetoTrix" "--managed-by=user" "--format=json"
        if ($LASTEXITCODE -ne 0) { throw "Falha ao listar chaves." }
        $chavesTrix = @((($listaTrix -join "") | ConvertFrom-Json))
        if ($chavesTrix.Count -ne 0) {
            throw "Ja existe chave gerenciada pelo usuario. Nao criar outra."
        }

        $politicaTrix = & $gcloudTrix projects get-iam-policy $projetoTrix "--format=json"
        if ($LASTEXITCODE -ne 0) { throw "Falha ao conferir papeis do projeto." }
        $politicaTrix = ($politicaTrix -join "") | ConvertFrom-Json
        $vinculosTrix = @($politicaTrix.bindings | Where-Object {
            $_.members -contains "serviceAccount:$contaTrix"
        })
        if ($vinculosTrix.Count -ne 0) {
            throw "A conta possui papel direto no projeto. Conferir escopo antes de criar chave."
        }

        $servicoTrix = & $gcloudTrix run services get-iam-policy trix-api-staging "--project=$projetoTrix" "--region=southamerica-east1" "--format=json"
        if ($LASTEXITCODE -ne 0) { throw "Falha ao conferir servico." }
        $servicoTrix = ($servicoTrix -join "") | ConvertFrom-Json
        $invocadorTrix = @($servicoTrix.bindings | Where-Object {
            $_.role -eq "roles/run.invoker" -and $_.members -contains "serviceAccount:$contaTrix" -and -not $_.condition
        })
        if ($invocadorTrix.Count -ne 1) { throw "Permissao de invocacao divergente." }

        $acessoTrix = & $gcloudTrix auth print-access-token "--account=medicatrix2025@gmail.com"
        if ($LASTEXITCODE -ne 0 -or -not $acessoTrix) { throw "Credencial do operador indisponivel." }
        $acessoTrix = ($acessoTrix -join "").Trim()
        $etapaTrix = "CRIACAO_DA_UNICA_CHAVE_AUTORIZADA"
        $pedidoTrix = @{
            Uri = "https://iam.googleapis.com/v1/projects/$projetoTrix/serviceAccounts/$contaTrix/keys"
            Method = "Post"
            Headers = @{ Authorization = "Bearer $acessoTrix" }
            ContentType = "application/json"
            Body = (@{
                privateKeyType = "TYPE_GOOGLE_CREDENTIALS_FILE"
                keyAlgorithm = "KEY_ALG_RSA_2048"
            } | ConvertTo-Json -Compress)
            MaximumRedirection = 0
            TimeoutSec = 60
        }
        $criacaoSolicitadaTrix = $true
        $respostaTrix = Invoke-RestMethod @pedidoTrix
        $recursoTrix = [string]$respostaTrix.name
        if ($recursoTrix -notmatch '^projects/[^/]+/serviceAccounts/[^/]+/keys/[A-Za-z0-9_-]+$') {
            throw "Identificador da chave ausente ou invalido."
        }
        $identificadorTrix = ($recursoTrix -split "/")[-1]

        $etapaTrix = "VALIDACAO_DO_JSON_EM_MEMORIA"
        $jsonTrix = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($respostaTrix.privateKeyData))
        $credencialTrix = $jsonTrix | ConvertFrom-Json
        if ($credencialTrix.type -ne "service_account" -or
            $credencialTrix.project_id -ne $projetoTrix -or
            $credencialTrix.client_email -ne $contaTrix -or
            $credencialTrix.token_uri -ne "https://oauth2.googleapis.com/token" -or
            $credencialTrix.private_key_id -ne $identificadorTrix -or
            -not $credencialTrix.private_key.StartsWith("-----BEGIN PRIVATE KEY-----")) {
            throw "Credencial divergente do escopo autorizado."
        }
        $jsonTrix = $credencialTrix | ConvertTo-Json -Compress -Depth 5
        if ($jsonTrix.Length -gt 3500) { throw "Credencial excede limite previsto do segredo Wix." }

        $etapaTrix = "CONFERENCIA_DA_CHAVE_CRIADA"
        $listaTrix = & $gcloudTrix iam service-accounts keys list "--iam-account=$contaTrix" "--project=$projetoTrix" "--managed-by=user" "--format=json"
        if ($LASTEXITCODE -ne 0) { throw "Falha na releitura da chave." }
        $chavesTrix = @((($listaTrix -join "") | ConvertFrom-Json))
        if ($chavesTrix.Count -ne 1 -or
            (($chavesTrix[0].name -split "/")[-1]) -ne $identificadorTrix) {
            throw "Quantidade ou identidade de chave divergente."
        }

        $etapaTrix = "TRANSFERENCIA"
        Set-Clipboard -Value $jsonTrix
        $concluidoTrix = $true
    } catch {
        Write-Host "RESULTADO: BLOQUEADO"
        Write-Host "ETAPA: $etapaTrix"
        Write-Host "TIPO: $($_.Exception.GetType().Name)"
        Write-Host "CRIACAO SOLICITADA: $criacaoSolicitadaTrix"
        if ($identificadorTrix) { Write-Host "ID DA CHAVE (METADADO): $identificadorTrix" }
        if ($recursoTrix -match '^projects/[^/]+/serviceAccounts/[^/]+/keys/[A-Za-z0-9_-]+$' -and $acessoTrix) {
            try {
                $excluirTrix = @{
                    Uri = "https://iam.googleapis.com/v1/$recursoTrix"
                    Method = "Delete"
                    Headers = @{ Authorization = "Bearer $acessoTrix" }
                    MaximumRedirection = 0
                    TimeoutSec = 30
                }
                $null = Invoke-RestMethod @excluirTrix
                Write-Host "CHAVE RECEM-CRIADA: REVOGADA APOS FALHA"
            } catch {
                Write-Host "REVOGACAO DA CHAVE RECEM-CRIADA: NAO CONFIRMADA"
            }
        }
        Write-Host "NAO REPETIR ANTES DO DIAGNOSTICO"
    } finally {
        $acessoTrix = $respostaTrix = $jsonTrix = $credencialTrix = $pedidoTrix = $excluirTrix = $null
    }

    if (-not $concluidoTrix) { throw "Preparacao bloqueada. Envie somente o diagnostico." }
    Write-Host "CONTA: $contaTrix"
    Write-Host "ID DA CHAVE (METADADO): $identificadorTrix"
    Write-Host "CHAVES GERENCIADAS PELO USUARIO: 1"
    Write-Host "CREDENCIAL JSON: COPIADA PARA A AREA DE TRANSFERENCIA"
    Write-Host "ARQUIVO LOCAL DE CREDENCIAL: NAO CRIADO"
    Write-Host "NOVOS PAPEIS IAM: 0"
    Write-Host "PUBLICACOES: 0"
    Write-Host "Cole somente no VALOR do segredo TRIX_GOOGLE_STAGING_INVOKER_CREDENTIALS_JSON."
    Write-Host "=== FIM ==="
}
