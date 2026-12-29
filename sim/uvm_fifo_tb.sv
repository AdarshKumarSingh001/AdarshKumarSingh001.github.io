// ============================================================
// Complete Runnable UVM 1.2 Environment — Synchronous FIFO
// Simulate (EDA Playground / Xcelium / VCS / Questa):
//   xrun -uvm fifo_sv_rtl.sv uvm_fifo_tb.sv +UVM_TESTNAME=fifo_base_test
// ============================================================
`timescale 1ns/1ps
import uvm_pkg::*;
`include "uvm_macros.svh"

`uvm_analysis_imp_decl(_push)
`uvm_analysis_imp_decl(_pop)

class fifo_txn extends uvm_sequence_item;
    rand bit        is_push;
    rand bit        is_pop;
    rand fifo_pkt_t wdata;
    fifo_pkt_t      rdata;
    logic           full_flag, empty_flag;

    constraint c_act { is_push || is_pop; wdata.valid == 1'b1; }

    `uvm_object_utils(fifo_txn)
    function new(string name = "fifo_txn"); super.new(name); endfunction
endclass

class fifo_rand_seq extends uvm_sequence #(fifo_txn);
    `uvm_object_utils(fifo_rand_seq)
    function new(string name = "fifo_rand_seq"); super.new(name); endfunction

    task body();
        repeat (40) begin
            fifo_txn req = fifo_txn::type_id::create("req");
            start_item(req);
            assert(req.randomize());
            finish_item(req);
        end
    endtask
endclass

class fifo_driver extends uvm_driver #(fifo_txn);
    `uvm_component_utils(fifo_driver)
    virtual fifo_if #(.DEPTH(8)) vif;

    function new(string name, uvm_component parent); super.new(name, parent); endfunction
    function void build_phase(uvm_phase phase);
        if (!uvm_config_db#(virtual fifo_if #(.DEPTH(8)))::get(this, "", "vif", vif))
            `uvm_fatal("DRV", "fifo_if not found in config_db")
    endfunction

    task run_phase(uvm_phase phase);
        vif.push <= 0; vif.pop <= 0; vif.wdata <= '0;
        @(posedge vif.rst_n);
        forever begin
            seq_item_port.get_next_item(req);
            @(negedge vif.clk);
            vif.push  <= req.is_push;
            vif.pop   <= req.is_pop;
            vif.wdata <= req.wdata;
            @(posedge vif.clk);
            @(negedge vif.clk);
            vif.push <= 0; vif.pop <= 0;
            seq_item_port.item_done();
        end
    endtask
endclass

class fifo_monitor extends uvm_monitor;
    `uvm_component_utils(fifo_monitor)
    virtual fifo_if #(.DEPTH(8)) vif;
    uvm_analysis_port #(fifo_txn) push_ap;
    uvm_analysis_port #(fifo_txn) pop_ap;

    function new(string name, uvm_component parent);
        super.new(name, parent);
        push_ap = new("push_ap", this);
        pop_ap  = new("pop_ap",  this);
    endfunction
    function void build_phase(uvm_phase phase);
        if (!uvm_config_db#(virtual fifo_if #(.DEPTH(8)))::get(this, "", "vif", vif))
            `uvm_fatal("MON", "fifo_if not found in config_db")
    endfunction

    task run_phase(uvm_phase phase);
        @(posedge vif.rst_n);
        forever begin
            @(posedge vif.clk); #1;
            if (vif.push) begin
                fifo_txn tr = fifo_txn::type_id::create("push_tr");
                tr.wdata = vif.wdata; tr.full_flag = vif.full;
                push_ap.write(tr);
            end
            if (vif.pop) begin
                fifo_txn tr = fifo_txn::type_id::create("pop_tr");
                tr.rdata = vif.rdata; tr.empty_flag = vif.empty;
                pop_ap.write(tr);
            end
        end
    endtask
endclass

class fifo_scoreboard extends uvm_scoreboard;
    `uvm_component_utils(fifo_scoreboard)
    uvm_analysis_imp_push #(fifo_txn, fifo_scoreboard) push_imp;
    uvm_analysis_imp_pop  #(fifo_txn, fifo_scoreboard) pop_imp;
    fifo_pkt_t ref_q[$];
    int checked = 0;

    function new(string name, uvm_component parent);
        super.new(name, parent);
        push_imp = new("push_imp", this);
        pop_imp  = new("pop_imp",  this);
    endfunction

    function void write_push(fifo_txn txn);
        if (!txn.full_flag) ref_q.push_back(txn.wdata);
    endfunction

    function void write_pop(fifo_txn txn);
        if (!txn.empty_flag && ref_q.size() > 0) begin
            fifo_pkt_t exp = ref_q.pop_front();
            if (txn.rdata !== exp)
                `uvm_error("SB", $sformatf("FIFO mismatch: got=0x%02h exp=0x%02h", txn.rdata.data, exp.data))
            else
                checked++;
        end
    endfunction

    function void report_phase(uvm_phase phase);
        `uvm_info("SB", $sformatf("FIFO UVM Scoreboard PASSED %0d pop checks (remaining q=%0d)", checked, ref_q.size()), UVM_NONE)
    endfunction
endclass

class fifo_env extends uvm_env;
    `uvm_component_utils(fifo_env)
    uvm_sequencer #(fifo_txn) sqr;
    fifo_driver     drv;
    fifo_monitor    mon;
    fifo_scoreboard sb;

    function new(string name, uvm_component parent); super.new(name, parent); endfunction
    function void build_phase(uvm_phase phase);
        sqr = uvm_sequencer#(fifo_txn)::type_id::create("sqr", this);
        drv = fifo_driver::type_id::create("drv", this);
        mon = fifo_monitor::type_id::create("mon", this);
        sb  = fifo_scoreboard::type_id::create("sb", this);
    endfunction
    function void connect_phase(uvm_phase phase);
        drv.seq_item_port.connect(sqr.seq_item_export);
        mon.push_ap.connect(sb.push_imp);
        mon.pop_ap.connect(sb.pop_imp);
    endfunction
endclass

class fifo_base_test extends uvm_test;
    `uvm_component_utils(fifo_base_test)
    fifo_env env;
    function new(string name, uvm_component parent); super.new(name, parent); endfunction
    function void build_phase(uvm_phase phase); env = fifo_env::type_id::create("env", this); endfunction
    task run_phase(uvm_phase phase);
        fifo_rand_seq seq = fifo_rand_seq::type_id::create("seq");
        phase.raise_objection(this);
        seq.start(env.sqr);
        #40;
        phase.drop_objection(this);
    endtask
endclass

module uvm_fifo_tb_top;
    logic clk = 0, rst_n = 0;
    always #5 clk = ~clk;
    initial begin #18 rst_n = 1; end

    fifo_if #(.DEPTH(8)) bus (.clk(clk), .rst_n(rst_n));
    fifo    #(.DEPTH(8)) dut (.bus(bus));

    initial begin
        $dumpfile("uvm_fifo.vcd");
        $dumpvars(0, uvm_fifo_tb_top);
        uvm_config_db#(virtual fifo_if #(.DEPTH(8)))::set(null, "*", "vif", bus);
        run_test("fifo_base_test");
    end
endmodule
