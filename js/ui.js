class UIManager {
    constructor(storage) {
        this.storage = storage;
        this.currentFilter = 'all';
    }

    async init() {
        this.setupTheme();
        await this.renderAll();
    }

    setupTheme() {
        const isDark = localStorage.getItem('promanager_theme') === 'dark';
        if (isDark) {
            document.documentElement.setAttribute('data-theme', 'dark');
            document.querySelector('#themeToggle i').className = 'fas fa-sun';
        }
    }

    toggleTheme() {
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        if (isDark) {
            document.documentElement.removeAttribute('data-theme');
            localStorage.setItem('promanager_theme', 'light');
            document.querySelector('#themeToggle i').className = 'fas fa-moon';
        } else {
            document.documentElement.setAttribute('data-theme', 'dark');
            localStorage.setItem('promanager_theme', 'dark');
            document.querySelector('#themeToggle i').className = 'fas fa-sun';
        }
    }

    async renderAll() {
        await this.renderStats();
        await this.renderDashboardAnalytics();
        await this.renderProjects();
    }

    async renderStats() {
        const stats = await this.storage.getStats();
        const container = document.getElementById('statsContainer');
        
        container.innerHTML = `
            <!-- Projects Row -->
            <div class="stat-card" data-report-type="total-projects" onclick="app.openReport('total-projects')">
                <div class="stat-icon"><i class="fas fa-layer-group"></i></div>
                <div class="stat-info">
                    <h3>${stats.totalProjects}</h3>
                    <p>Total de Projetos</p>
                </div>
            </div>
            <div class="stat-card" data-report-type="projects-in-progress" onclick="app.openReport('projects-in-progress')">
                <div class="stat-icon" style="background: rgba(99,102,241,0.15); color: #6366f1;"><i class="fas fa-spinner"></i></div>
                <div class="stat-info">
                    <h3>${stats.projectsInProgress}</h3>
                    <p>Projetos em Andamento</p>
                </div>
            </div>
            <div class="stat-card" data-report-type="active-projects" onclick="app.openReport('active-projects')">
                <div class="stat-icon" style="background: var(--status-paused-bg); color: var(--status-paused-text);"><i class="fas fa-box"></i></div>
                <div class="stat-info">
                    <h3>${stats.projectsNotStarted}</h3>
                    <p>Projetos não Iniciados</p>
                </div>
            </div>
            <div class="stat-card" data-report-type="completed-projects" onclick="app.openReport('completed-projects')">
                <div class="stat-icon" style="background: var(--status-done-bg); color: var(--status-done-text);"><i class="fas fa-check-double"></i></div>
                <div class="stat-info">
                    <h3>${stats.completedProjects}</h3>
                    <p>Projetos Concluídos</p>
                </div>
            </div>

            <!-- Tasks Row -->
            <div class="stat-card" data-report-type="total-tasks" onclick="app.openReport('total-tasks')">
                <div class="stat-icon" style="background: var(--status-pending-bg); color: var(--status-pending-text);"><i class="fas fa-tasks"></i></div>
                <div class="stat-info">
                    <h3>${stats.totalTasks}</h3>
                    <p>Total de Atividades</p>
                </div>
            </div>
            <div class="stat-card" data-report-type="in-progress" onclick="app.openReport('in-progress')">
                <div class="stat-icon" style="background: rgba(99,102,241,0.15); color: #6366f1;"><i class="fas fa-spinner"></i></div>
                <div class="stat-info">
                    <h3>${stats.inProgressTasks}</h3>
                    <p>Atividades em Andamento</p>
                </div>
            </div>
            <div class="stat-card" data-report-type="overdue" onclick="app.openReport('overdue')">
                <div class="stat-icon" style="background: #fee2e2; color: #dc2626;"><i class="fas fa-exclamation-circle"></i></div>
                <div class="stat-info">
                    <h3 style="color: ${stats.overdueTasks > 0 ? '#dc2626' : 'inherit'}">${stats.overdueTasks}</h3>
                    <p>Atividades Atrasadas</p>
                </div>
            </div>
            <div class="stat-card" data-report-type="completed-tasks" onclick="app.openReport('completed-tasks')">
                <div class="stat-icon" style="background: var(--status-done-bg); color: var(--status-done-text);"><i class="fas fa-check-circle"></i></div>
                <div class="stat-info">
                    <h3>${stats.completedTasks}</h3>
                    <p>Atividades Concluídas</p>
                </div>
            </div>
            
            ${stats.pendingApprovals > 0 ? `
            <div class="stat-card" data-report-type="pending-approvals" onclick="app.openReport('pending-approvals')" style="grid-column: span 1; border: 1px solid #f59e0b; background: rgba(245, 158, 11, 0.05);">
                <div class="stat-icon" style="background: rgba(245, 158, 11, 0.15); color: #f59e0b;"><i class="fas fa-bell"></i></div>
                <div class="stat-info">
                    <h3 style="color: #f59e0b">${stats.pendingApprovals}</h3>
                    <p style="color: #f59e0b; font-weight:600;">Pendente de Aprovações</p>
                </div>
            </div>` : ''}
        `;
    }

    async renderProjects() {
        const container = document.getElementById('projectsList');
        let projects = await this.storage.getProjects();
        
        if (this.currentFilter !== 'all') {
            projects = projects.filter(p => p.status === this.currentFilter);
        }

        const isAdmin = this.storage.canEditAll();
        const btnNewProject = document.getElementById('btnNewProject');
        const btnNewTask = document.getElementById('btnNewTask');
        
        if (btnNewProject) btnNewProject.classList.toggle('d-none', !isAdmin);
        if (btnNewTask) btnNewTask.classList.toggle('d-none', !isAdmin);

        if (projects.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-folder-open"></i>
                    <p>Nenhum projeto encontrado.</p>
                    ${isAdmin ? '<button class="btn btn-primary" onclick="app.openProjectModal()">Criar Primeiro Projeto</button>' : ''}
                </div>
            `;
            return;
        }

        const headerHtml = `
            <div class="projects-header-row">
                <div style="width:40px;"></div>
                <div>Projeto</div>
                <div>Atividades</div>
                <div>Status</div>
                <div style="padding-right: 1.5rem;">Progresso</div>
                <div style="text-align:right;">Ações</div>
            </div>
        `;

        const projectsData = await Promise.all(projects.map(async project => {
            const tasks = await this.storage.getTasksByProject(project.id);
            const weights = { 'pendente': 0, 'em-progresso': 0.5, 'concluido': 1 };
            const totalWeight = tasks.reduce((sum, t) => sum + (weights[t.status] ?? 0), 0);
            const progress = tasks.length === 0 ? 0 : Math.round((totalWeight / tasks.length) * 100);
            const html = await this.generateProjectHTML(project, tasks, progress);
            return { project, tasks, progress, html };
        }));

        const totalTasksGlobal = projectsData.reduce((sum, p) => sum + p.tasks.length, 0);
        const avgProgressGlobal = projectsData.length === 0 ? 0 : Math.round(projectsData.reduce((sum, p) => sum + p.progress, 0) / projectsData.length);

        const footerHtml = `
            <div class="project-row" style="background: var(--surface-hover); border-top: 2px solid var(--border); border-bottom: none; cursor: default;">
                <div style="width:40px;"></div>
                <div class="project-main-info">
                    <div style="width:42px; text-align:center;"><i class="fas fa-chart-line" style="color:var(--primary);"></i></div>
                    <span class="project-name" style="font-size: 1.1rem;">TOTAL</span>
                </div>
                <div class="project-stat" style="font-size: 1.2rem;">${totalTasksGlobal} <small>Atividades</small></div>
                <div style="color:var(--text-muted); font-size: 0.8rem; font-weight: 600;">UNIFICADOS</div>
                <div class="project-progress-col" style="color:var(--secondary); font-size: 1.2rem; font-weight: 800;">
                    ${avgProgressGlobal}% <small style="display:block; font-size:0.65rem; color:var(--text-muted); font-weight:500;">Média</small>
                </div>
                <div style="text-align:right; font-size: 0.75rem; color: var(--text-muted); font-weight: 500;">Atualizado agora</div>
            </div>
        `;

        const statusBarHtml = `
            <div style="background: rgba(16, 185, 129, 0.1); color: #10b981; padding: 0.8rem 1.5rem; display: flex; align-items: center; gap: 0.75rem; font-size: 0.85rem; font-weight: 600; border-top: 1px solid var(--border);">
                <i class="fas fa-check-circle"></i> Todos os dados unificados. Atualizado em tempo real.
            </div>
        `;

        container.innerHTML = headerHtml + projectsData.map(p => p.html).join('') + footerHtml + statusBarHtml;
    }

    async renderDashboardAnalytics() {
        const projects = await this.storage.getProjects();
        const tasks = await this.storage.getTasks();

        // 1. Chart: Status das Atividades
        const tCounts = { pendente: 0, 'em-progresso': 0, concluido: 0 };
        tasks.forEach(t => { if(tCounts[t.status] !== undefined) tCounts[t.status]++; });

        this._renderChart('tasksChart', 
            ['Pendente', 'Em Andamento', 'Concluída'], 
            [tCounts.pendente, tCounts['em-progresso'], tCounts.concluido], 
            ['#f59e0b', '#6366f1', '#10b981'], // Solid vibrant background
            ['transparent', 'transparent', 'transparent'] // Cleaner look
        );

        // 2. Chart: Status dos Projetos
        const pCounts = { 'nao-iniciado': 0, 'em-andamento': 0, pausado: 0, concluido: 0 };
        projects.forEach(p => { if(pCounts[p.status] !== undefined) pCounts[p.status]++; });

        this._renderChart('projectsChart', 
            ['Não Iniciado', 'Em Andamento', 'Pausado', 'Concluído'], 
            [pCounts['nao-iniciado'], pCounts['em-andamento'], pCounts.pausado, pCounts.concluido], 
            ['#94a3b8', '#6366f1', '#f59e0b', '#10b981'], // Solid vibrant background
            ['transparent', 'transparent', 'transparent', 'transparent']
        );

        // 3. Assignees WORKLOAD (Carga de Tabalho da Equipe)
        const team = {};
        tasks.forEach(t => {
            if (!t.owner) return;
            const nome = t.owner.trim();
            if (!team[nome]) team[nome] = { p: 0, a: 0, c: 0, projectsWorkingOn: new Set() };
            
            if (t.status === 'pendente') team[nome].p++;
            else if (t.status === 'em-progresso') team[nome].a++;
            else if (t.status === 'concluido') team[nome].c++;
            
            if (t.status !== 'concluido') team[nome].projectsWorkingOn.add(t.projectId);
        });

        const listContainer = document.getElementById('assigneesList');
        const sortedTeam = Object.entries(team).sort((a,b) => (b[1].p + b[1].a) - (a[1].p + a[1].a)); // Sort by workload

        if (sortedTeam.length === 0) {
            listContainer.innerHTML = `<div class="empty-state" style="padding: 1rem;"><i class="fas fa-users" style="font-size:1.5rem;"></i><p>Nenhuma atribuição encontrada.</p></div>`;
            return;
        }

        listContainer.innerHTML = sortedTeam.map(([nome, data]) => {
            const initials = nome.split(' ').map(n=>n[0]).join('').substring(0,2).toUpperCase();
            return `
                <div class="assignee-item" style="cursor: pointer; transition: 0.2s;" onclick="app.openReport('assignee', '${nome.replace(/'/g, "\\'")}')" onmouseover="this.style.borderColor='var(--primary)'" onmouseout="this.style.borderColor='var(--border)'">
                    <div class="assignee-avatar">${initials}</div>
                    <div class="assignee-info">
                        <div class="assignee-name">${this.escapeHTML(nome)}</div>
                        <div class="assignee-metrics">
                            <span style="display:inline-flex; align-items:center; gap:0.3rem;"><i class="fas fa-hammer" style="color:#6366f1"></i> ${data.a} Executando | ${data.p} na Fila</span>
                            <span style="display:inline-flex; align-items:center; gap:0.3rem;"><i class="fas fa-layer-group" style="color:#10b981"></i> Envolvido em ${data.projectsWorkingOn.size} projeto(s)</span>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    _renderChart(canvasId, labels, data, bgColors, borderColors) {
        const ctx = document.getElementById(canvasId);
        if (!ctx) return;
        
        // Obter variáveis de tema para cor da legenda
        const isDark = document.body.dataset.theme === 'dark';
        const textColor = isDark ? '#e2e8f0' : '#475569';
        
        // Destroy existing chart if it exists to avoid overlaps
        if (window[canvasId + '_instance']) {
            window[canvasId + '_instance'].destroy();
        }

        window[canvasId + '_instance'] = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: bgColors,
                    borderColor: borderColors,
                    borderWidth: 2,
                    hoverOffset: 6,
                    borderRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { 
                        position: 'bottom', 
                        labels: { 
                            color: textColor,
                            boxWidth: 12, 
                            padding: 15,
                            usePointStyle: true,
                            font: { family: "'Inter', sans-serif" } 
                        } 
                    }
                },
                cutout: '70%',
                layout: { padding: 10 }
            }
        });
    }

    async generateProjectHTML(project, preloadedTasks = null, preloadedProgress = null) {
        const tasks = preloadedTasks || await this.storage.getTasksByProject(project.id);
        const progress = preloadedProgress !== null ? preloadedProgress : (() => {
            const weights = { 'pendente': 0, 'em-progresso': 0.5, 'concluido': 1 };
            const totalWeight = tasks.reduce((sum, t) => sum + (weights[t.status] ?? 0), 0);
            return tasks.length === 0 ? 0 : Math.round((totalWeight / tasks.length) * 100);
        })();
        
        let dateStr = 'S/ Prazo';
        if (project.deadline) {
            const [y, m, d] = project.deadline.split('-');
            dateStr = `${d}/${m}/${y}`;
        }

        const statusLabel = { 
            'nao-iniciado': 'NÃO INICIADO', 
            'em-andamento': 'EM ANDAMENTO', 
            'pausado': 'PAUSADO', 
            'concluido': 'CONCLUÍDO' 
        }[project.status] || project.status.toUpperCase();

        const tasksHtml = tasks.length === 0 
            ? '<p style="color: var(--text-muted); font-size: 0.8rem; padding: 0.5rem; text-align:center;">Nenhuma atividade cadastrada.</p>'
            : tasks.map(t => this.generateTaskHTML(t)).join('');

        const isAdmin = this.storage.canEditAll();
        
        const actionsHtml = isAdmin ? `
            <div class="project-actions" onclick="event.stopPropagation()" style="display: flex; align-items: center; justify-content: flex-end; gap: 0.5rem;">
                <select class="btn btn-ghost" style="padding: 2px; width: auto; font-size: 0.7rem;" onchange="app.changeProjectStatus('${project.id}', this.value)" title="Alterar Status">
                    <option value="" disabled selected>Status</option>
                    <option value="nao-iniciado" ${project.status === 'nao-iniciado' ? 'selected' : ''}>Não Iniciado</option>
                    <option value="em-andamento" ${project.status === 'em-andamento' ? 'selected' : ''}>Em Andamento</option>
                    <option value="pausado" ${project.status === 'pausado' ? 'selected' : ''}>Pausado</option>
                    <option value="concluido" ${project.status === 'concluido' ? 'selected' : ''}>Concluído</option>
                </select>
                <button class="btn btn-ghost" onclick="app.switchView('singleProject', '${project.id}')" title="Modo Apresentação (Foco Cliente)"><i class="fas fa-tv" style="color:var(--primary);"></i></button>
                <button class="btn btn-ghost" onclick="app.editProject('${project.id}')" title="Editar"><i class="fas fa-edit"></i></button>
                <button class="btn btn-ghost danger" onclick="app.confirmDelete('project', '${project.id}')" title="Excluir"><i class="fas fa-trash"></i></button>
            </div>` : `
            <div class="project-actions" onclick="event.stopPropagation()">
                <button class="btn btn-ghost" onclick="app.switchView('singleProject', '${project.id}')" title="Ver Detalhes (Modo Foco)"><i class="fas fa-tv" style="color:var(--primary);"></i></button>
            </div>`;

        return `
            <div class="project-row" onclick="this.classList.toggle('expanded')" data-id="${project.id}">
                <div style="width: 40px; display: flex; align-items: center; justify-content: center;">
                    <i class="fas fa-chevron-right project-chevron"></i>
                </div>
                <div class="project-main-info">
                    <div class="project-icon">
                        <i class="fas fa-layer-group"></i>
                    </div>
                    <div class="project-name-wrapper">
                        <span class="project-name">${this.escapeHTML(project.name)}</span>
                        <span class="project-deadline"><i class="far fa-calendar-alt"></i> ${dateStr}</span>
                    </div>
                </div>
                <div class="project-stat">
                    ${tasks.length}
                    <small>Atividades</small>
                </div>
                <div>
                    <span class="badge ${project.status}">${statusLabel}</span>
                </div>
                <div class="project-progress-col">
                    <span class="progress-percentage">${progress}%</span>
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: ${progress}%"></div>
                    </div>
                </div>
                <div style="text-align:right;">
                    ${actionsHtml}
                </div>
            </div>
            <div class="project-tasks-container">
                <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 1rem; padding-bottom: 0.5rem; border-bottom: 1px solid var(--border);">
                    <i class="fas fa-info-circle"></i> <strong>Descrição:</strong> ${this.escapeHTML(project.desc || 'Sem descrição cadastrada.')}
                </p>
                <div class="project-tasks-header">
                    <h4><i class="fas fa-tasks"></i> Atividades do Projeto</h4>
                    ${isAdmin ? `
                        <button class="btn btn-ghost" onclick="app.openTaskModal('${project.id}')" style="font-size: 0.75rem; color: var(--primary)">
                            <i class="fas fa-plus"></i> Nova Atividade
                        </button>` : ''}
                </div>
                <div class="tasks-list">
                    ${tasksHtml}
                </div>
            </div>
        `;
    }

    generateTaskHTML(task) {
        const priorityColors = {
            'baixa': 'priority-baixa',
            'media': 'priority-media',
            'alta': 'priority-alta'
        };

        const descHtml = task.desc ? `<textarea class="task-desc box-view" readonly>${this.escapeHTML(task.desc)}</textarea>` : '';
        const feedbackHtml = (task.evidence && task.evidence.feedbackAdmin && typeof task.evidence.feedbackAdmin === 'string') ? `
            <div class="feedback-admin" style="background:#fffbeb; border: 2px solid #f59e0b; border-radius: 8px; padding: 0.8rem; margin-top: 0.6rem; font-size: 0.8rem; box-shadow: 0 2px 4px rgba(245, 158, 11, 0.1);">
                <div style="color:#d97706; font-weight:700; display:flex; align-items:center; gap:0.4rem; margin-bottom:0.3rem;">
                    <i class="fas fa-exclamation-triangle"></i> AJUSTE SOLICITADO (Admin):
                </div>
                <div style="color:#451a03; line-height:1.5; font-weight:500;">${this.escapeHTML(task.evidence.feedbackAdmin)}</div>
            </div>
        ` : '';

        // Format and check deadline
        let deadlineHtml = '';
        if (task.deadline) {
            const today = new Date().toISOString().split('T')[0];
            const isOverdue = task.status !== 'concluido' && task.deadline < today;
            const [y, m, d] = task.deadline.split('-');
            const dateFormatted = `${d}/${m}/${y}`;
            deadlineHtml = `<span class="badge" style="background:${isOverdue ? '#fee2e2' : 'var(--bg-secondary)'}; color:${isOverdue ? '#dc2626' : 'var(--text-muted)'}; font-weight:${isOverdue ? '600' : '400'}">
                <i class="fas fa-calendar-day"></i> ${dateFormatted}${isOverdue ? ' ⚠ Atrasada' : ''}
            </span>`;
        }

        const canEdit = this.storage.canEditTask(task);
        const isAdmin = this.storage.canEditAll();

        return `
            <div class="task-item" data-task-id="${task.id}" ${feedbackHtml ? 'style="border-left: 4px solid #f59e0b;"' : ''}>
                <div class="task-meta" style="margin-top: 0; margin-bottom: 0.5rem; width: 100%; flex-wrap: wrap; gap: 0.3rem;">
                    <span class="badge ${priorityColors[task.priority]}"><i class="fas fa-flag"></i> ${task.priority}</span>
                    <span class="badge ${task.status}">${{ 'pendente': 'Pendente', 'em-progresso': 'Em Andamento', 'concluido': 'Concluído' }[task.status] || task.status}</span>
                    ${task.owner ? `<span class="badge" style="background:var(--bg-secondary);color:var(--text-muted);"><i class="fas fa-user"></i> ${this.escapeHTML(task.owner)}</span>` : ''}
                    ${deadlineHtml}
                </div>
                <div class="task-actions" style="margin-bottom: 0.5rem; width: 100%;">
                    ${canEdit && task.status !== 'revisao' ? `
                    <select class="task-status-select" onchange="app.handleTaskStatusChange('${task.id}', this.value, this)">
                        <option value="pendente" ${task.status === 'pendente' ? 'selected' : ''}>Pendente</option>
                        <option value="em-progresso" ${task.status === 'em-progresso' ? 'selected' : ''}>Em Andamento</option>
                        <option value="concluido" ${task.status === 'concluido' ? 'selected' : ''}>Concluído</option>
                    </select>` : ''}
                    
                    ${task.status === 'revisao' ? `
                        <div class="approval-header" style="background: rgba(245, 158, 11, 0.1); border: 1px solid #f59e0b; border-radius: 6px; padding: 0.5rem; display: flex; flex-direction: column; gap: 0.4rem; width: 100%;">
                            <div style="display:flex; align-items:center; gap:0.5rem;">
                                <i class="fas fa-bell" style="color: #f59e0b"></i>
                                <span style="font-size: 0.72rem; color: #d97706; font-weight: 600;">AGUARDANDO APROVAÇÃO</span>
                                ${isAdmin ? `
                                    <div style="margin-left:auto; display:flex; gap:0.25rem;">
                                        <button class="btn btn-primary" style="padding: 0.1rem 0.5rem; font-size: 0.65rem; background:#10b981; border-color:#10b981" onclick="app.approveTask('${task.id}')">Aprovar</button>
                                        <button class="btn btn-outline" style="padding: 0.1rem 0.5rem; font-size: 0.65rem;" onclick="app.rejectTask('${task.id}')">Recusar</button>
                                    </div>
                                ` : ''}
                            </div>
                            ${task.evidence ? `
                                <div style="background: var(--bg-secondary); border-radius: 4px; padding: 0.5rem 0.6rem; font-size: 0.78rem;">
                                    <div style="color:var(--text-muted); margin-bottom:0.2rem;"><i class="fas fa-user"></i> <strong>${this.escapeHTML(task.evidence.submittedBy || '')}</strong> escreveu:</div>
                                    <div style="color:var(--text-primary); font-style:italic;">“${this.escapeHTML(task.evidence.comment || '')}”</div>
                                    ${task.evidence.fileUrl ? `
                                    <button onclick="app.downloadEvidence('${task.id}')" style="display:inline-flex; align-items:center; gap:0.4rem; margin-top:0.5rem; background:var(--primary); color:white; border:none; border-radius:6px; padding:0.3rem 0.7rem; font-size:0.75rem; cursor:pointer;">
                                        <i class="fas fa-download"></i> Baixar: ${this.escapeHTML(task.evidence.fileName || 'Arquivo Anexado')}
                                    </button>` : ''}
                                </div>
                            ` : ''}
                        </div>
                    ` : ''}

                    ${isAdmin ? `
                    <div style="display: flex; gap: 0.25rem; margin-left: auto;">
                        <button class="btn btn-ghost" style="padding: 2px" onclick="app.editTask('${task.id}')"><i class="fas fa-edit"></i></button>
                        <button class="btn btn-ghost danger" style="padding: 2px" onclick="app.confirmDelete('task', '${task.id}')"><i class="fas fa-trash"></i></button>
                    </div>` : ''}
                </div>
                <div class="task-info" style="width: 100%;">
                    <h5>${this.escapeHTML(task.name)}</h5>
                    ${descHtml}
                    ${feedbackHtml}
                </div>
            </div>
        `;
    }

    // Modal Methods
    openModal(modalId) {
        document.getElementById(modalId).classList.add('active');
    }

    closeModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) modal.classList.remove('active');
    }

    renderUserProfile() {
        const { nickname, role } = this.storage.getCurrentUser();
        const profileEl = document.getElementById('userProfile');
        const navUsers = document.getElementById('navUsers');
        if (!profileEl) return;

        if (!nickname) {
            profileEl.innerHTML = '';
            return;
        }

        const roleLabels = { 'admin': 'Administrador', 'editor': 'Editor', 'colaborador': 'Colaborador' };
        const roleLabel = roleLabels[role] || role;
        const initial = nickname.charAt(0).toUpperCase();

        profileEl.innerHTML = `
            <div class="user-badge shadow-sm">
                <div class="user-avatar">${initial}</div>
                <div class="user-info">
                    <span class="user-name">${this.escapeHTML(nickname)}</span>
                    <span class="user-role">${roleLabel}</span>
                    <button class="btn-logout" id="btnLogout">
                        <i class="fas fa-sign-out-alt"></i> Sair do Perfil
                    </button>
                </div>
            </div>
        `;

        // Visibility based on role
        const isAdmin = this.storage.canEditAll();
        if (navUsers) navUsers.classList.toggle('d-none', !isAdmin);
        
        // Notification indicator in sidebar if items pending
        if (isAdmin) {
            this.storage.getPendingApprovals().then(pending => {
                const navDashboard = document.querySelector('[data-view="dashboard"]');
                if (navDashboard && pending.length > 0) {
                    const badge = document.createElement('span');
                    badge.className = 'nav-badge';
                    badge.textContent = pending.length;
                    badge.style.cssText = 'background:#f59e0b; color:white; border-radius:50%; font-size:0.6rem; padding: 0.1rem 0.4rem; margin-left: auto;';
                    // Remove existing if any
                    const old = navDashboard.querySelector('.nav-badge');
                    if (old) old.remove();
                    navDashboard.appendChild(badge);
                }
            });
        }
        
        // Hide "New Project" if not admin
        const btnNewProject = document.getElementById('btnNewProject');
        if (btnNewProject) btnNewProject.classList.toggle('d-none', !isAdmin);

        const btnLogout = document.getElementById('btnLogout');
        if (btnLogout) {
            btnLogout.addEventListener('click', () => {
                sessionStorage.removeItem('control_ati_user');
                sessionStorage.removeItem('control_ati_role');
                sessionStorage.removeItem('control_ati_fullname');
                window.location.reload();
            });
        }
    }

    updateUserSelects(users) {
        const selects = ['projectOwner', 'taskOwner'];
        const sortedUsers = [...users].sort((a,b) => a.fullName.localeCompare(b.fullName));

        selects.forEach(id => {
            const el = document.getElementById(id);
            if (!el) return;
            
            // Keep the first option (placeholder)
            const firstOption = el.options[0];
            el.innerHTML = '';
            el.appendChild(firstOption);
            
            sortedUsers.forEach(u => {
                const opt = document.createElement('option');
                opt.value = u.fullName; // Ou u.nickname dependendo da preferência
                opt.textContent = `${u.fullName} (${u.nickname})`;
                el.appendChild(opt);
            });
        });
    }

    renderUsersList(users) {
        const listEl = document.getElementById('usersList');
        if (!listEl) return;

        if (!users.length) {
            listEl.innerHTML = '<tr><td colspan="4" style="text-align:center; padding: 2rem; color: var(--text-muted);">Nenhum usuário cadastrado.</td></tr>';
            return;
        }

        const roleLabels = { 'admin': 'Administrador', 'editor': 'Editor', 'colaborador': 'Colaborador' };

        listEl.innerHTML = users.map(u => `
            <tr data-user-id="${u.id}">
                <td style="font-weight:600;">${this.escapeHTML(u.fullName)}</td>
                <td style="font-family: monospace; color: var(--primary);">${this.escapeHTML(u.nickname)}</td>
                <td><span class="role-badge role-${u.role}">${roleLabels[u.role] || u.role}</span></td>
                <td style="text-align:right;">
                    <button class="btn btn-outline btn-sm action-edit-user" title="Editar">
                        <i class="fas fa-edit"></i>
                    </button>
                    ${u.nickname.toLowerCase() !== 'admin' ? `
                    <button class="btn btn-outline btn-sm action-delete-user" style="color:#ef4444;" title="Excluir">
                        <i class="fas fa-trash"></i>
                    </button>` : ''}
                </td>
            </tr>
        `).join('');
    }

    openLoginModal() {
        const modal = document.getElementById('loginModal');
        if (modal) {
            modal.classList.add('active');
            document.getElementById('loginName').focus();
        }
    }

    closeLoginModal() {
        const modal = document.getElementById('loginModal');
        if (modal) modal.classList.remove('active');
    }

    // Toasts
    showToast(message, type = 'success') {
        const container = document.getElementById('toastContainer');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        const icon = type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle';
        
        toast.innerHTML = `
            <i class="fas ${icon} ${type}"></i>
            <span>${message}</span>
        `;
        
        container.appendChild(toast);
        
        // Remove after 3s
        setTimeout(() => {
            toast.style.animation = 'slideOut 0.3s ease forwards';
            setTimeout(() => {
                if (container.contains(toast)) container.removeChild(toast);
            }, 300);
        }, 3000);
    }

    // --- Report Panel ---
    openReportModal(config) {
        document.getElementById('reportTitle').textContent = config.title;
        const iconEl = document.getElementById('reportIcon');
        iconEl.innerHTML = `<i class="fas ${config.icon}"></i>`;
        iconEl.style.cssText = `background:${config.iconBg}; color:${config.iconColor}; display:flex; align-items:center; justify-content:center;`;
        document.getElementById('reportBody').innerHTML = config.body;
        document.getElementById('reportOverlay').classList.add('active');
    }

    closeReportModal() {
        document.getElementById('reportOverlay').classList.remove('active');
    }

    // Helpers
    escapeHTML(str) {
        if (!str) return '';
        return str.replace(/[&<>'"]/g, 
            tag => ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                "'": '&#39;',
                '"': '&quot;'
            }[tag] || tag)
        );
    }

    async renderSingleProject(projectId) {
        const container = document.getElementById('singleProjectContent');
        const project = await this.storage.getProject(projectId);
        const tasks = await this.storage.getTasksByProject(projectId);

        if (!project) {
            container.innerHTML = '<p style="padding:2rem;text-align:center;">Projeto não encontrado.</p>';
            return;
        }

        // Header and Title update
        document.getElementById('singleProjectTitle').textContent = project.name;
        const btnPrint = document.getElementById('btnPrintReport');
        if (btnPrint) {
            btnPrint.onclick = () => app.generateReport(projectId);
        }
        
        const headerStatus = document.getElementById('singleProjectHeaderStatus');
        headerStatus.className = `badge ${project.status}`;
        headerStatus.textContent = { 'nao-iniciado': 'Não Iniciado', 'em-andamento': 'Em Andamento', 'pausado': 'Pausado', 'concluido': 'Concluido' }[project.status] || project.status;

        // Progress calc
        const weights = { 'pendente': 0, 'em-progresso': 0.5, 'concluido': 1 };
        const totalWeight = tasks.reduce((sum, t) => sum + (weights[t.status] ?? 0), 0);
        const progress = tasks.length === 0 ? 0 : Math.round((totalWeight / tasks.length) * 100);

        let dateStr = 'S/ Prazo';
        if (project.deadline) {
            const [y, m, d] = project.deadline.split('-');
            dateStr = `${d}/${m}/${y}`;
        }

        // Project metrics calculation
        const inProgressCount = tasks.filter(t => t.status === 'em-progresso' || t.status === 'revisao').length;
        const completedCount = tasks.filter(t => t.status === 'concluido').length;
        
        const today = new Date().toISOString().split('T')[0];
        const overdueCount = tasks.filter(t => t.status !== 'concluido' && t.deadline && t.deadline < today).length;

        const metricsHtml = `
            <div style="margin-bottom: 1.25rem;">
                <h4 style="margin-bottom:0.75rem; color: var(--text-muted); text-transform: uppercase; font-size: 0.75rem; letter-spacing: 0.1em; display:flex; align-items:center; gap:0.5rem; font-weight:700; opacity:0.8;">
                    <i class="fas fa-chart-line"></i> ATIVIDADES E ANDAMENTO DO PROJETO
                </h4>
                <div class="focus-metrics">
                    <div class="focus-stat-card">
                    <i class="fas fa-tasks"></i>
                    <div>
                        <span class="focus-stat-label">Total GERAL</span>
                        <div class="focus-stat-value">${tasks.length}</div>
                    </div>
                </div>
                <div class="focus-stat-card">
                    <i class="fas fa-spinner" style="color:#6366f1;"></i>
                    <div>
                        <span class="focus-stat-label">Em Execução</span>
                        <div class="focus-stat-value" style="color:#6366f1;">${inProgressCount}</div>
                    </div>
                </div>
                <div class="focus-stat-card">
                    <i class="fas fa-check-double" style="color:#10b981;"></i>
                    <div>
                        <span class="focus-stat-label">Concluídas</span>
                        <div class="focus-stat-value" style="color:#10b981;">${completedCount}</div>
                    </div>
                </div>
                <div class="focus-stat-card" style="${overdueCount > 0 ? 'background: #fff1f2; border-color:#fda4af;' : ''}">
                    <i class="fas fa-exclamation-circle" style="color:${overdueCount > 0 ? '#e11d48' : '#cbd5e1'};"></i>
                    <div>
                        <span class="focus-stat-label">Atrasadas</span>
                        <div class="focus-stat-value" style="color:${overdueCount > 0 ? '#e11d48' : 'inherit'};">${overdueCount}</div>
                    </div>
                </div>
                <div class="focus-stat-card">
                    <i class="fas fa-chart-pie"></i>
                    <div>
                        <span class="focus-stat-label">Progresso</span>
                        <div class="focus-stat-value">${progress}%</div>
                    </div>
                </div>
                <div class="focus-stat-card">
                    <i class="far fa-calendar-alt"></i>
                    <div>
                        <span class="focus-stat-label">Prazo Final</span>
                        <div class="focus-stat-value">${dateStr}</div>
                    </div>
                </div>
            </div>
        </div>
        `;

        const descHtml = `
            <div class="focus-description-box">
                <h4><i class="fas fa-align-left"></i> Descrição do Projeto</h4>
                <div class="focus-description-content">${this.escapeHTML(project.desc || 'Consulte os objetivos detalhados abaixo nas atividades listadas.')}</div>
            </div>
        `;

        const tasksHtml = tasks.length === 0 
           ? '<div style="padding:3rem; text-align:center; color:var(--text-muted);"><i class="fas fa-folder-open-o fa-3x" style="opacity:0.2;"></i><p>Este projeto ainda não possui atividades cadastradas.</p></div>'
           : tasks.map(t => this.generateTaskHTML(t)).join('');

        container.innerHTML = `
            ${metricsHtml}
            ${descHtml}
            <div style="margin-top: 1.5rem;">
                <h4 style="margin-bottom:1rem; border-bottom: 2px solid var(--border); padding-bottom: 0.4rem; display:flex; align-items:center; gap:0.5rem; font-size: 0.95rem;">
                    <i class="fas fa-stream"></i> Cronograma de Atividades
                </h4>
                <div class="tasks-list">
                    ${tasksHtml}
                </div>
            </div>
        `;
    }

    async generateProjectStandaloneHTML(projectId) {
        const project = await this.storage.getProject(projectId);
        const tasks = await this.storage.getTasksByProject(projectId);
        if (!project) return '';

        const today = new Date().toLocaleDateString('pt-BR');
        
        // Progress calc weighted (Em Andamento = 50%, Revisão = 80%, Concluído = 100%)
        const weights = { 'pendente': 0, 'em-progresso': 0.5, 'revisao': 0.8, 'concluido': 1 };
        const totalWeight = tasks.reduce((sum, t) => sum + (weights[t.status] ?? 0), 0);
        const progress = tasks.length === 0 ? 0 : Math.round((totalWeight / tasks.length) * 100);

        return `
            <!DOCTYPE html>
            <html lang="pt-BR">
            <head>
                <meta charset="UTF-8">
                <title>Relatório Técnico: ${this.escapeHTML(project.name)}</title>
                <style>
                    :root { --primary: #4f46e5; --text: #1f2937; --border: #e2e8f0; }
                    body { font-family: 'Inter', 'Segoe UI', Arial, sans-serif; line-height: 1.6; color: var(--text); max-width: 900px; margin: 0 auto; padding: 2cm; background: #fff; }
                    .header { text-align: center; margin-bottom: 3rem; border-bottom: 2px solid var(--border); padding-bottom: 2rem; position: relative; }
                    .header h1 { color: var(--primary); font-size: 2rem; margin-bottom: 0.5rem; }
                    .header .meta { color: #6b7280; font-size: 0.9rem; }
                    .print-btn { 
                        position: absolute; top: 0; right: 0; 
                        background: var(--primary); color: white; border: none; 
                        padding: 10px 20px; border-radius: 8px; font-weight: 600; cursor: pointer;
                    }
                    section { margin-bottom: 3rem; }
                    h2 { color: var(--primary); border-left: 6px solid var(--primary); padding-left: 1.2rem; margin-top: 0; font-size: 1.5rem; text-transform: uppercase; }
                    h3 { font-size: 1.1rem; margin-top: 2rem; border-bottom: 1px solid var(--border); padding-bottom: 5px; }
                    table { width: 100%; border-collapse: collapse; margin: 1.5rem 0; font-size: 0.95rem; }
                    th { text-align: left; background: #f8fafc; padding: 12px; border: 1px solid var(--border); font-weight: 700; color: #334155; }
                    td { padding: 12px; border: 1px solid var(--border); }
                    .progress-box { background: #eff6ff; border-radius: 12px; padding: 2rem; display: flex; align-items: center; justify-content: space-between; border: 1px solid #dbeafe; }
                    .progress-value { font-size: 2.5rem; font-weight: 800; color: var(--primary); }
                    .footer { text-align: center; font-size: 0.8rem; color: #94a3b8; margin-top: 5rem; border-top: 1px solid var(--border); padding-top: 2rem; }
                    @media print { .print-btn { display: none; } body { padding: 0; } }
                </style>
                <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css">
            </head>
            <body>
                <button class="print-btn" onclick="window.print()">
                    <i class="fas fa-print"></i> Imprimir / Salvar PDF
                </button>
                <div class="header">
                    <h1>MANUAL DE EXECUÇÃO E REPORTE TÉCNICO</h1>
                    <div class="meta">PROJETO: <strong>${this.escapeHTML(project.name)}</strong></div>
                    <div class="meta">Emissão: ${today}</div>
                </div>

                <section>
                    <h2>1.0 INFORMAÇÕES DO PROJETO</h2>
                    <table>
                        <tr>
                            <th width="30%">Identificador:</th>
                            <td>${this.escapeHTML(project.name)}</td>
                        </tr>
                        <tr>
                            <th>Gestor Responsável:</th>
                            <td>${this.escapeHTML(project.owner || 'Não Definido')}</td>
                        </tr>
                        <tr>
                            <th>Prazo Final Estipulado:</th>
                            <td>${project.deadline ? project.deadline.split('-').reverse().join('/') : 'A definir'}</td>
                        </tr>
                        <tr>
                            <th>Status de Governança:</th>
                            <td><strong>${project.status.toUpperCase()}</strong></td>
                        </tr>
                    </table>
                </section>

                <section>
                    <h2>2.0 DESCRIÇÃO TÉCNICA DO ESCOPO</h2>
                    <p style="text-align: justify; white-space: pre-line;">${this.escapeHTML(project.desc || 'Nenhuma descrição detalhada registrada para este projeto.')}</p>
                </section>

                <section>
                    <h2>3.0 CRONOGRAMA DE ATIVIDADES E ENTREGAS</h2>
                    <table>
                        <thead>
                            <tr>
                                <th width="5%">#</th>
                                <th width="45%">Atividade</th>
                                <th width="20%">Responsável</th>
                                <th width="15%">Prazo</th>
                                <th width="15%">Situação</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${tasks.map((t, i) => `
                                <tr>
                                    <td align="center">${i + 1}</td>
                                    <td>
                                        <strong>${this.escapeHTML(t.name)}</strong>
                                        ${t.desc ? `<br><small style="color:#64748b;">Obs: ${this.escapeHTML(t.desc)}</small>` : ''}
                                    </td>
                                    <td>${this.escapeHTML(t.owner || '-')}</td>
                                    <td align="center">${t.deadline ? t.deadline.split('-').reverse().join('/') : '-'}</td>
                                    <td align="center"><strong>${t.status.toUpperCase()}</strong></td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </section>

                <section>
                    <h2>4.0 ÍNDICE DE PROGRESSO CONSOLIDADO</h2>
                    <div class="progress-box">
                        <div>
                            <strong>Status de Finalização:</strong><br>
                            Este índice reflete a porcentagem de atividades concluídas em relação ao total planejado.
                        </div>
                        <div class="progress-value">${progress}%</div>
                    </div>
                </section>

                <div class="footer">
                    <p>Relatório Gerado por Control Ati Fer 1.0 — Manual de Execução Standalone</p>
                    <p><strong>Ferreson Media Group</strong> — Todos os direitos reservados &copy; ${new Date().getFullYear()}</p>
                </div>
            </body>
            </html>
        `;
    }

    renderManualStyleReport(projectId) { /* Mantido para retrocompatibilidade se necessário */ }
    closeReportOverlay() {
        const reportOverlay = document.getElementById('reportOverlay');
        if (reportOverlay) reportOverlay.classList.add('d-none');
        document.body.style.overflow = '';
    }
}
