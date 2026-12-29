// ============================================================
// Complete Runnable UVM 1.2 Verification TB — 4-bit ALU
// Simulate (EDA Playground / Xcelium / VCS / Questa):
//   xrun -uvm alu_rtl.v uvm_alu_tb.sv +UVM_TESTNAME=alu_base_test
// ============================================================
`timescale 1ns/1ps
import uvm_pkg::*;
`include "uvm_macros.svh"

interface alu_if;
    logic [3:0] a, b, result;
    logic [2:0] op;
    logic       carry, zero;
endinterface

class alu_txn extends uvm_sequence_item;
    rand logic [3:0] a, b;
    rand logic [2:0] op;
    logic [3:0]      result;
    logic            carry, zero;

    constraint c_op { op inside {[3'b000:3'b100]}; }

    `uvm_object_utils_begin(alu_txn)
        `uvm_field_int(a, UVM_ALL_ON)
        `uvm_field_int(b, UVM_ALL_ON)
        `uvm_field_int(op, UVM_ALL_ON)
        `uvm_field_int(result, UVM_ALL_ON)
        `uvm_field_int(carry, UVM_ALL_ON)
    `uvm_object_utils_end

    function new(string name = "alu_txn"); super.new(name); endfunction
endclass

class alu_random_seq extends uvm_sequence #(alu_txn);
    `uvm_object_utils(alu_random_seq)
    function new(string name = "alu_random_seq"); super.new(name); endfunction

    task body();
        repeat (50) begin
            alu_txn req = alu_txn::type_id::create("req");
            start_item(req);
            assert(req.randomize());
            finish_item(req);
        end
    endtask
endclass

class alu_driver extends uvm_driver #(alu_txn);
    `uvm_component_utils(alu_driver)
    virtual alu_if vif;

    function new(string name, uvm_component parent); super.new(name, parent); endfunction
    function void build_phase(uvm_phase phase);
        if (!uvm_config_db#(virtual alu_if)::get(this, "", "vif", vif))
            `uvm_fatal("DRV", "alu_if not found in config_db")
    endfunction

    task run_phase(uvm_phase phase);
        forever begin
            seq_item_port.get_next_item(req);
            vif.a  <= req.a;
            vif.b  <= req.b;
            vif.op <= req.op;
            #10;
            seq_item_port.item_done();
        end
    endtask
endclass

class alu_monitor extends uvm_monitor;
    `uvm_component_utils(alu_monitor)
    virtual alu_if vif;
    uvm_analysis_port #(alu_txn) ap;

    function new(string name, uvm_component parent);
        super.new(name, parent);
        ap = new("ap", this);
    endfunction
    function void build_phase(uvm_phase phase);
        if (!uvm_config_db#(virtual alu_if)::get(this, "", "vif", vif))
            `uvm_fatal("MON", "alu_if not found in config_db")
    endfunction

    task run_phase(uvm_phase phase);
        forever begin
            #10;
            alu_txn tr = alu_txn::type_id::create("tr");
            tr.a = vif.a; tr.b = vif.b; tr.op = vif.op;
            tr.result = vif.result; tr.carry = vif.carry; tr.zero = vif.zero;
            ap.write(tr);
        end
    endtask
endclass

class alu_scoreboard extends uvm_scoreboard;
    `uvm_component_utils(alu_scoreboard)
    uvm_analysis_imp #(alu_txn, alu_scoreboard) analysis_export;
    int pass_cnt = 0;

    function new(string name, uvm_component parent);
        super.new(name, parent);
        analysis_export = new("analysis_export", this);
    endfunction

    function void write(alu_txn txn);
        logic [4:0] exp;
        case (txn.op)
            3'b000: exp = txn.a + txn.b;
            3'b001: exp = txn.a - txn.b;
            3'b010: exp = {1'b0, txn.a & txn.b};
            3'b011: exp = {1'b0, txn.a | txn.b};
            3'b100: exp = {1'b0, txn.a ^ txn.b};
            default: exp = 0;
        endcase
        if (txn.result !== exp[3:0] || txn.carry !== exp[4])
            `uvm_error("SB", $sformatf("op=%0b a=%0h b=%0h got=%0h exp=%0h",
                                       txn.op, txn.a, txn.b, txn.result, exp[3:0]))
        else
            pass_cnt++;
    endfunction

    function void report_phase(uvm_phase phase);
        `uvm_info("SB", $sformatf("ALU UVM Scoreboard PASSED %0d transactions", pass_cnt), UVM_NONE)
    endfunction
endclass

class alu_env extends uvm_env;
    `uvm_component_utils(alu_env)
    uvm_sequencer #(alu_txn) sqr;
    alu_driver     drv;
    alu_monitor    mon;
    alu_scoreboard sb;

    function new(string name, uvm_component parent); super.new(name, parent); endfunction
    function void build_phase(uvm_phase phase);
        sqr = uvm_sequencer#(alu_txn)::type_id::create("sqr", this);
        drv = alu_driver::type_id::create("drv", this);
        mon = alu_monitor::type_id::create("mon", this);
        sb  = alu_scoreboard::type_id::create("sb", this);
    endfunction
    function void connect_phase(uvm_phase phase);
        drv.seq_item_port.connect(sqr.seq_item_export);
        mon.ap.connect(sb.analysis_export);
    endfunction
endclass

class alu_base_test extends uvm_test;
    `uvm_component_utils(alu_base_test)
    alu_env env;
    function new(string name, uvm_component parent); super.new(name, parent); endfunction
    function void build_phase(uvm_phase phase); env = alu_env::type_id::create("env", this); endfunction
    task run_phase(uvm_phase phase);
        alu_random_seq seq = alu_random_seq::type_id::create("seq");
        phase.raise_objection(this);
        seq.start(env.sqr);
        #20;
        phase.drop_objection(this);
    endtask
endclass

module uvm_alu_tb_top;
    alu_if aif();
    alu #(.W(4)) dut (.a(aif.a), .b(aif.b), .op(aif.op),
                      .result(aif.result), .carry(aif.carry), .zero(aif.zero));
    initial begin
        $dumpfile("uvm_alu.vcd");
        $dumpvars(0, uvm_alu_tb_top);
        uvm_config_db#(virtual alu_if)::set(null, "*", "vif", aif);
        run_test("alu_base_test");
    end
endmodule
